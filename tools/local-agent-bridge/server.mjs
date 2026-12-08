#!/usr/bin/env node
import { createServer } from 'node:http';
import { spawn, spawnSync } from 'node:child_process';
import { randomBytes, timingSafeEqual } from 'node:crypto';
import { createInterface } from 'node:readline';
import { resolve } from 'node:path';
import { existsSync } from 'node:fs';

const HOST = '127.0.0.1';
const PORT = Number(process.env.ETERYNX_BRIDGE_PORT || 4179);
const ROOT = resolve(process.env.ETERYNX_PROJECT_DIR || process.cwd());
const ALLOWED_ORIGINS = new Set([
  'https://reaccionador2jeje.github.io',
  'http://localhost:5173',
  'http://127.0.0.1:5173'
]);
const TOKEN = randomBytes(24).toString('hex');
const tasks = new Map();
const MAX_BODY = 32 * 1024;
const MAX_OUTPUT = 120_000;
const TASK_TTL = 30 * 60 * 1000;

if (!existsSync(resolve(ROOT, 'package.json')) || !existsSync(resolve(ROOT, 'AGENTS.md'))) {
  console.error('Run this bridge from the root of the ETERYNX repository (package.json and AGENTS.md required).');
  process.exit(1);
}

const agents = {
  opencode: { label: 'OpenCode', command: 'opencode', args: prompt => ['run', prompt] },
  claude: { label: 'Claude Code', command: 'claude', args: prompt => ['-p', prompt] },
  copilot: { label: 'GitHub Copilot CLI', command: 'copilot', args: prompt => ['-p', prompt] },
  codex: { label: 'OpenAI Codex CLI', command: 'codex', args: prompt => ['exec', '--sandbox', 'workspace-write', prompt] }
};
const available = Object.fromEntries(Object.entries(agents).map(([id, agent]) => [
  id, spawnSync('which', [agent.command], { encoding: 'utf8' }).status === 0
]));

function cors(origin) {
  if (!origin || !ALLOWED_ORIGINS.has(origin)) return {};
  return { 'access-control-allow-origin': origin, 'access-control-allow-methods': 'GET, POST, OPTIONS', 'access-control-allow-headers': 'content-type, authorization', vary: 'Origin' };
}
function send(res, status, data, origin) {
  res.writeHead(status, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', ...cors(origin) });
  res.end(JSON.stringify(data));
}
function authorized(req) {
  const supplied = (req.headers.authorization || '').replace(/^Bearer\s+/i, '');
  const a = Buffer.from(supplied);
  const b = Buffer.from(TOKEN);
  return a.length === b.length && timingSafeEqual(a, b);
}
async function readBody(req) {
  let body = '';
  for await (const chunk of req) {
    body += chunk;
    if (Buffer.byteLength(body) > MAX_BODY) throw new Error('Request body is too large.');
  }
  return JSON.parse(body || '{}');
}
function askApproval(agent, prompt) {
  return new Promise(resolveAnswer => {
    const terminal = createInterface({ input: process.stdin, output: process.stdout });
    console.log('\\n----------------------------------------');
    console.log('ETERYNX task approval');
    console.log('Agent:', agent);
    console.log('Project:', ROOT);
    console.log('Task:', prompt.slice(0, 1600));
    if (prompt.length > 1600) console.log('[Task continues…]');
    terminal.question('Allow this agent to run in this project? Type YES to approve: ', answer => {
      terminal.close();
      resolveAnswer(answer.trim() === 'YES');
    });
  });
}
function startTask(agentId, prompt) {
  const agent = agents[agentId];
  const id = randomBytes(12).toString('hex');
  const task = { id, agent: agent.label, status: 'awaiting_approval', output: '', error: null, createdAt: new Date().toISOString() };
  tasks.set(id, task);
  (async () => {
    const approved = await askApproval(agent.label, prompt);
    if (!approved) { task.status = 'rejected'; task.output = 'The task was not approved in the local terminal.'; return; }
    task.status = 'running';
    const fullPrompt = [
      'You are working inside the ETERYNX repository. Read AGENTS.md before editing.',
      'Work only inside this repository. Preserve the .etx v1 format and existing desktop/Android controls.',
      'Do not expose, print, or commit secrets. Do not run destructive commands, publish releases, or deploy.',
      'Make complete, tested changes. Report changed files and checks actually run.',
      'USER TASK:\\n' + prompt
    ].join('\\n\\n');
    const safeEnv = Object.fromEntries(['PATH','HOME','USER','LOGNAME','SHELL','TERM','LANG','LC_ALL','XDG_CONFIG_HOME','TMPDIR'].filter(key => process.env[key]).map(key => [key, process.env[key]]));\n    const child = spawn(agent.command, agent.args(fullPrompt), { cwd: ROOT, env: safeEnv, stdio: ['ignore', 'pipe', 'pipe'], shell: false });
    let settled = false;
    const finish = (status, error = null) => {
      if (settled) return;
      settled = true; clearTimeout(timeout); task.status = status; task.error = error;
    };
    const append = chunk => { task.output = (task.output + chunk.toString()).slice(-MAX_OUTPUT); };
    child.stdout.on('data', append); child.stderr.on('data', append);
    child.on('error', error => finish('failed', error.message));
    child.on('close', code => finish(code === 0 ? 'completed' : 'failed', code === 0 ? null : 'Agent exited with code ' + code));
    const timeout = setTimeout(() => { child.kill('SIGTERM'); finish('failed', 'Agent timed out after 10 minutes.'); }, 10 * 60 * 1000);
  })().catch(error => { task.status = 'failed'; task.error = error.message; });
  return task;
}

const server = createServer(async (req, res) => {
  const origin = req.headers.origin || '';
  if (req.method === 'OPTIONS') { res.writeHead(204, cors(origin)); return res.end(); }
  const url = new URL(req.url, 'http://' + HOST);
  if (!['GET', 'POST'].includes(req.method)) return send(res, 405, { error: 'Method not allowed.' }, origin);
  if (url.pathname === '/api/health' && req.method === 'GET') {
    return send(res, 200, { ok: true, service: 'eterynx-local-agent-bridge', version: '1.0.0', project: 'ETERYNX' }, origin);
  }
  if (!ALLOWED_ORIGINS.has(origin) && origin !== '') return send(res, 403, { error: 'This browser origin is not allowed.' }, origin);
  if (!authorized(req)) return send(res, 401, { error: 'Enter the local bridge token shown in its terminal.' }, origin);
  if (url.pathname === '/api/agents' && req.method === 'GET') {
    return send(res, 200, { ok: true, agents: Object.entries(agents).map(([id, agent]) => ({ id, name: agent.label, available: available[id] })) .concat([{ id: 'antigravity', name: 'Google Antigravity', available: false, mode: 'external' }]) }, origin);
  }
  if (url.pathname === '/api/tasks' && req.method === 'POST') {
    try {
      const body = await readBody(req);
      const agent = String(body.agent || '');
      const prompt = String(body.prompt || '').trim();
      if (!agents[agent]) return send(res, 400, { error: 'This provider does not have a supported local CLI. Use the external assistant handoff.' }, origin);
      if (!available[agent]) return send(res, 409, { error: agents[agent].label + ' CLI is not installed or is not in PATH.' }, origin);
      if (!prompt || prompt.length > 20_000) return send(res, 400, { error: 'Task must contain between 1 and 20000 characters.' }, origin);
      const task = startTask(agent, prompt);
      return send(res, 202, { ok: true, task: { id: task.id, status: task.status } }, origin);
    } catch (error) { return send(res, 400, { error: error.message || 'Invalid request.' }, origin); }
  }
  const match = url.pathname.match(/^\/api\/tasks\/([a-f0-9]{24})$/);
  if (match && req.method === 'GET') {
    const task = tasks.get(match[1]);
    if (!task) return send(res, 404, { error: 'Task not found. Tasks are kept only while this bridge process is running.' }, origin);
    return send(res, 200, { ok: true, task }, origin);
  }
  send(res, 404, { error: 'Not found.' }, origin);
});
server.listen(PORT, HOST, () => {
  console.log('ETERYNX Local Agent Bridge is listening on http://' + HOST + ':' + PORT);
  console.log('Project:', ROOT);
  console.log('Available local CLIs:', Object.entries(available).filter(([, ok]) => ok).map(([id]) => id).join(', ') || 'none detected');
  console.log('Browser token (paste into ETERYNX AI Studio):', TOKEN);
  console.log('Keep this terminal open. Each task requires typing YES here.');
});
