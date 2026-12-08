const API_VERSION = "1.1.0";
const WORLD_IDS = ["genesis", "neon-city", "red-frontier", "azure"];
const WORLD_INDEX_URL = "https://raw.githubusercontent.com/Reaccionador2Jeje/ETERYNX/main/public/worlds/index.json";
const WORLD_BASE_URL = "https://raw.githubusercontent.com/Reaccionador2Jeje/ETERYNX/main/public/worlds/";
const DEFAULT_FRONTEND = "https://reaccionador2jeje.github.io/ETERYNX/";
const CORS_HEADERS = {
  "access-control-allow-origin": DEFAULT_FRONTEND.replace(/\/$/, ""),
  "access-control-allow-methods": "GET, POST, OPTIONS",
  "access-control-allow-headers": "content-type, authorization",
  "access-control-max-age": "86400",
  "vary": "Origin",
};

function headersFor(request, env, extra = {}) {
  const origin = request.headers.get("origin");
  const allowed = env.FRONTEND_ORIGIN || DEFAULT_FRONTEND.replace(/\/$/, "");
  return {
    ...CORS_HEADERS,
    "access-control-allow-origin": origin === allowed ? allowed : CORS_HEADERS["access-control-allow-origin"],
    ...extra,
  };
}
function json(data, status = 200, request, env, extra = {}) {
  return new Response(JSON.stringify(data, null, 2), {
    status,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "no-store",
      "x-eterynx-api-version": API_VERSION,
      ...headersFor(request, env, extra),
    },
  });
}
function error(code, message, status, request, env) {
  return json({ ok: false, error: { code, message } }, status, request, env);
}
function randomId(bytes = 32) {
  const data = new Uint8Array(bytes);
  crypto.getRandomValues(data);
  return [...data].map((v) => v.toString(16).padStart(2, "0")).join("");
}
function kv(env) { return env.WORLDS_KV || null; }
async function fetchJson(url, headers = {}) {
  const response = await fetch(url, {
    headers: { accept: "application/vnd.github+json", "user-agent": "ETERYNX-World-API/1.1", ...headers },
    cf: { cacheTtl: 120, cacheEverything: true },
  });
  if (!response.ok) throw new Error(`Upstream returned ${response.status}`);
  return response.json();
}
async function currentSession(request, env) {
  const store = kv(env);
  const id = (request.headers.get("authorization") || "").replace(/^Bearer\s+/i, "");
  if (!store || !/^[a-f0-9]{64}$/.test(id)) return null;
  const session = await store.get(`session:${id}`, "json");
  if (!session || !session.accessToken || !session.user) return null;
  return { id, ...session };
}
async function githubApi(path, token) {
  const response = await fetch(`https://api.github.com${path}`, {
    headers: {
      accept: "application/vnd.github+json",
      authorization: `Bearer ${token}`,
      "user-agent": "ETERYNX-World-API/1.1",
      "x-github-api-version": "2022-11-28",
    },
  });
  if (!response.ok) throw new Error(`GitHub API returned ${response.status}`);
  return response.json();
}
async function handleApi(request, url, env) {
  if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: headersFor(request, env) });
  const path = url.pathname.replace(/\/+$/, "") || "/";
  if (path === "/api" && request.method === "GET") {
    return json({ name: "ETERYNX World API", version: API_VERSION, status: "online", endpoints: ["/api/health", "/api/worlds", "/api/auth/github/device/start", "/api/auth/github/device/poll", "/api/auth/me", "/api/github/repos", "/api/github/connections"] }, 200, request, env);
  }
  if (path === "/api/health" && request.method === "GET") {
    return json({ ok: true, service: "eterynx-api", status: "healthy", version: API_VERSION, timestamp: new Date().toISOString(), githubOAuthConfigured: Boolean(env.GITHUB_CLIENT_ID && env.GITHUB_CLIENT_SECRET), githubDeviceFlowConfigured: Boolean(env.GITHUB_CLIENT_ID && kv(env)), sessionStoreConfigured: Boolean(kv(env)) }, 200, request, env);
  }
  if (path === "/api/auth/github/device/start" && request.method === "POST") {
    if (!env.GITHUB_CLIENT_ID || !kv(env)) return error("DEVICE_AUTH_NOT_CONFIGURED", "Set the public GITHUB_CLIENT_ID Worker variable and WORLDS_KV binding.", 503, request, env);
    try {
      const response = await fetch("https://github.com/login/device/code", {
        method: "POST",
        headers: { accept: "application/json", "content-type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({ client_id: env.GITHUB_CLIENT_ID, scope: "read:user user:email" }),
      });
      const device = await response.json();
      if (!response.ok || !device.device_code || !device.user_code) return error("DEVICE_AUTH_START_FAILED", device.error_description || "GitHub could not start device authorization. Check that Enable Device Flow is active in the OAuth App.", 502, request, env);
      const pollId = randomId(24);
      const interval = Math.max(5, Number(device.interval) || 5);
      const expiresIn = Math.max(60, Number(device.expires_in) || 900);
      await kv(env).put(`device-flow:${pollId}`, JSON.stringify({
        deviceCode: device.device_code,
        interval,
        nextPollAt: Date.now() + interval * 1000,
        expiresAt: Date.now() + expiresIn * 1000,
      }), { expirationTtl: expiresIn });
      return json({ ok: true, poll_id: pollId, user_code: device.user_code, verification_uri: device.verification_uri || "https://github.com/login/device", interval, expires_in: expiresIn }, 200, request, env);
    } catch {
      return error("DEVICE_AUTH_START_FAILED", "Could not contact GitHub to start device authorization.", 502, request, env);
    }
  }
  if (path === "/api/auth/github/device/poll" && request.method === "POST") {
    if (!env.GITHUB_CLIENT_ID || !kv(env)) return error("DEVICE_AUTH_NOT_CONFIGURED", "GitHub device authorization is not configured.", 503, request, env);
    let body;
    try { body = await request.json(); } catch { return error("INVALID_JSON", "Send a JSON request body.", 400, request, env); }
    const pollId = String(body.poll_id || "");
    if (!/^[a-f0-9]{48}$/.test(pollId)) return error("INVALID_DEVICE_SESSION", "The device authorization session is invalid.", 400, request, env);
    const key = `device-flow:${pollId}`;
    const flow = await kv(env).get(key, "json");
    if (!flow) return error("DEVICE_SESSION_EXPIRED", "The GitHub authorization code expired. Start again.", 410, request, env);
    if (Date.now() >= flow.expiresAt) {
      await kv(env).delete(key);
      return error("DEVICE_SESSION_EXPIRED", "The GitHub authorization code expired. Start again.", 410, request, env);
    }
    if (Date.now() < flow.nextPollAt) {
      return json({ ok: true, pending: true, retry_after: Math.max(1, Math.ceil((flow.nextPollAt - Date.now()) / 1000)) }, 200, request, env);
    }
    flow.nextPollAt = Date.now() + flow.interval * 1000;
    await kv(env).put(key, JSON.stringify(flow), { expirationTtl: Math.max(60, Math.ceil((flow.expiresAt - Date.now()) / 1000)) });
    try {
      const tokenResponse = await fetch("https://github.com/login/oauth/access_token", {
        method: "POST",
        headers: { accept: "application/json", "content-type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({
          client_id: env.GITHUB_CLIENT_ID,
          device_code: flow.deviceCode,
          grant_type: "urn:ietf:params:oauth:grant-type:device_code",
        }),
      });
      const tokenData = await tokenResponse.json();
      if (tokenData.error === "authorization_pending") return json({ ok: true, pending: true, retry_after: flow.interval }, 200, request, env);
      if (tokenData.error === "slow_down") {
        flow.interval += 5;
        flow.nextPollAt = Date.now() + flow.interval * 1000;
        await kv(env).put(key, JSON.stringify(flow), { expirationTtl: Math.max(60, Math.ceil((flow.expiresAt - Date.now()) / 1000)) });
        return json({ ok: true, pending: true, retry_after: flow.interval }, 200, request, env);
      }
      if (tokenData.error) {
        await kv(env).delete(key);
        return error("DEVICE_AUTH_REJECTED", tokenData.error_description || tokenData.error, 400, request, env);
      }
      if (!tokenResponse.ok || !tokenData.access_token) return error("DEVICE_AUTH_PENDING", "GitHub has not completed authorization yet.", 400, request, env);
      const user = await githubApi("/user", tokenData.access_token);
      const sessionId = randomId();
      await kv(env).put(`session:${sessionId}`, JSON.stringify({
        accessToken: tokenData.access_token,
        user: { id: user.id, login: user.login, name: user.name || user.login, avatar_url: user.avatar_url, html_url: user.html_url },
        createdAt: new Date().toISOString(),
        connections: [],
      }), { expirationTtl: 60 * 60 * 24 * 7 });
      await kv(env).delete(key);
      return json({ ok: true, authenticated: true, session_id: sessionId, user: { id: user.id, login: user.login, name: user.name || user.login, avatar_url: user.avatar_url, html_url: user.html_url } }, 200, request, env);
    } catch {
      return error("DEVICE_AUTH_POLL_FAILED", "Could not verify the GitHub device authorization.", 502, request, env);
    }
  }
  if (path === "/api/auth/github/start" && request.method === "GET") {
    if (!env.GITHUB_CLIENT_ID || !kv(env)) return error("AUTH_NOT_CONFIGURED", "GitHub OAuth and WORLDS_KV must be configured in the Worker.", 503, request, env);
    const state = randomId(24);
    await kv(env).put(`oauth-state:${state}`, "1", { expirationTtl: 600 });
    const callback = `https://${url.host}/api/auth/github/callback`;
    const authorize = new URL("https://github.com/login/oauth/authorize");
    authorize.searchParams.set("client_id", env.GITHUB_CLIENT_ID);
    authorize.searchParams.set("redirect_uri", callback);
    authorize.searchParams.set("scope", "read:user user:email");
    authorize.searchParams.set("state", state);
    return Response.redirect(authorize.toString(), 302);
  }
  if (path === "/api/auth/github/callback" && request.method === "GET") {
    const state = url.searchParams.get("state") || "";
    const code = url.searchParams.get("code") || "";
    if (!env.GITHUB_CLIENT_ID || !env.GITHUB_CLIENT_SECRET || !kv(env)) return error("AUTH_NOT_CONFIGURED", "GitHub OAuth and WORLDS_KV must be configured.", 503, request, env);
    const validState = await kv(env).get(`oauth-state:${state}`);
    await kv(env).delete(`oauth-state:${state}`);
    if (!validState || !code) return error("OAUTH_STATE_INVALID", "GitHub authorization expired. Please try again.", 400, request, env);
    const tokenResponse = await fetch("https://github.com/login/oauth/access_token", {
      method: "POST",
      headers: { accept: "application/json", "content-type": "application/json" },
      body: JSON.stringify({ client_id: env.GITHUB_CLIENT_ID, client_secret: env.GITHUB_CLIENT_SECRET, code }),
    });
    const tokenData = await tokenResponse.json();
    if (!tokenResponse.ok || !tokenData.access_token) return error("OAUTH_EXCHANGE_FAILED", "GitHub could not complete sign-in.", 502, request, env);
    const user = await githubApi("/user", tokenData.access_token);
    const sessionId = randomId();
    await kv(env).put(`session:${sessionId}`, JSON.stringify({
      accessToken: tokenData.access_token,
      user: { id: user.id, login: user.login, name: user.name || user.login, avatar_url: user.avatar_url, html_url: user.html_url },
      createdAt: new Date().toISOString(),
      connections: [],
    }), { expirationTtl: 60 * 60 * 24 * 7 });
    const frontend = env.FRONTEND_URL || DEFAULT_FRONTEND;
    return Response.redirect(`${frontend.replace(/\/$/, "")}/#github_session=${sessionId}`, 302);
  }
  if (path === "/api/auth/me" && request.method === "GET") {
    const session = await currentSession(request, env);
    return session ? json({ ok: true, user: session.user }, 200, request, env) : error("UNAUTHORIZED", "Sign in with GitHub to continue.", 401, request, env);
  }
  if (path === "/api/auth/logout" && request.method === "POST") {
    const session = await currentSession(request, env);
    if (session) await kv(env).delete(`session:${session.id}`);
    return json({ ok: true }, 200, request, env);
  }
  if (path === "/api/github/repos" && request.method === "GET") {
    const session = await currentSession(request, env);
    if (!session) return error("UNAUTHORIZED", "Sign in with GitHub first.", 401, request, env);
    try {
      const repos = await githubApi(`/users/${encodeURIComponent(session.user.login)}/repos?type=public&sort=updated&per_page=100`, session.accessToken);
      return json({ ok: true, repositories: repos.map((repo) => ({
        id: repo.id, full_name: repo.full_name, name: repo.name, description: repo.description,
        private: repo.private, html_url: repo.html_url, default_branch: repo.default_branch,
        updated_at: repo.updated_at,
      })) }, 200, request, env);
    } catch {
      return error("GITHUB_REPOSITORIES_FAILED", "Could not load public GitHub repositories.", 502, request, env);
    }
  }
  if (path === "/api/github/connections" && request.method === "GET") {
    const session = await currentSession(request, env);
    if (!session) return error("UNAUTHORIZED", "Sign in with GitHub first.", 401, request, env);
    return json({ ok: true, repositories: session.connections || [] }, 200, request, env);
  }
  const connectedWorld = path.match(/^\/api\/github\/connections\/([A-Za-z0-9_.-]+)\/([A-Za-z0-9_.-]+)\/world$/);
  if (connectedWorld && request.method === "GET") {
    const session = await currentSession(request, env);
    if (!session) return error("UNAUTHORIZED", "Sign in with GitHub first.", 401, request, env);
    const fullName = `${connectedWorld[1]}/${connectedWorld[2]}`;
    const connection = (session.connections || []).find((item) => item.full_name.toLowerCase() === fullName.toLowerCase());
    if (!connection) return error("REPOSITORY_NOT_CONNECTED", "Connect this repository first.", 404, request, env);
    if (!connection.world_path) return error("WORLD_FILE_NOT_FOUND", "This repository does not contain world.etx, worlds/world.etx or public/world.etx.", 404, request, env);
    try {
      const file = await githubApi(`/repos/${fullName}/contents/${encodeURIComponent(connection.world_path)}?ref=${encodeURIComponent(connection.default_branch)}`, session.accessToken);
      if (file.type !== "file" || !file.content) return error("WORLD_FILE_UNAVAILABLE", "The .etx file could not be read.", 502, request, env);
      const binary = atob(file.content.replace(/\\s/g, ""));
      const bytes = Uint8Array.from(binary, (char) => char.charCodeAt(0));
      const world = JSON.parse(new TextDecoder().decode(bytes));
      if (world?.format !== "eternyx-world" || world?.version !== 1 || typeof world?.world?.name !== "string") {
        return error("INVALID_WORLD_DATA", "The repository file is not a valid ETERYNX .etx world.", 422, request, env);
      }
      return json({ ok: true, repository: fullName, path: connection.world_path, world }, 200, request, env);
    } catch {
      return error("WORLD_IMPORT_FAILED", "Could not import the .etx file from GitHub.", 502, request, env);
    }
  }
  if (path === "/api/github/connections" && request.method === "POST") {
    const session = await currentSession(request, env);
    if (!session) return error("UNAUTHORIZED", "Sign in with GitHub first.", 401, request, env);
    let body;
    try { body = await request.json(); } catch { return error("INVALID_JSON", "Send a JSON request body.", 400, request, env); }
    const fullName = String(body.full_name || "").trim();
    if (!/^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/.test(fullName)) return error("INVALID_REPOSITORY", "Use the owner/repository format.", 400, request, env);
    try {
      const repo = await githubApi(`/repos/${fullName}`, session.accessToken);
      if (repo.private) return error("PRIVATE_REPOSITORY_REQUIRES_APP", "Private repositories will be enabled through the ETERYNX GitHub App. This first connector supports public repositories.", 403, request, env);
      const worldFiles = ["world.etx", "worlds/world.etx", "public/world.etx"];
      let worldPath = null;
      for (const path of worldFiles) {
        try {
          const file = await githubApi(`/repos/${fullName}/contents/${path}?ref=${encodeURIComponent(repo.default_branch)}`, session.accessToken);
          if (file.type === "file" && file.download_url) { worldPath = path; break; }
        } catch {}
      }
      const connection = {
        full_name: repo.full_name, html_url: repo.html_url, default_branch: repo.default_branch,
        description: repo.description || "", world_path: worldPath, connected_at: new Date().toISOString(),
      };
      const connections = session.connections || [];
      const next = [...connections.filter((item) => item.full_name.toLowerCase() !== repo.full_name.toLowerCase()), connection];
      await kv(env).put(`session:${session.id}`, JSON.stringify({ accessToken: session.accessToken, user: session.user, createdAt: session.createdAt, connections: next }), { expirationTtl: 60 * 60 * 24 * 7 });
      return json({ ok: true, repository: connection }, 201, request, env);
    } catch {
      return error("REPOSITORY_NOT_FOUND", "Repository not found or not accessible to this GitHub account.", 404, request, env);
    }
  }
  if (path === "/api/worlds" && request.method === "GET") {
    try {
      const worlds = await fetchJson(WORLD_INDEX_URL);
      return json({ ok: true, count: worlds.length, worlds: worlds.map(({ id, name, description, category, color }) => ({ id, name, description, category, color, endpoint: `/api/worlds/${encodeURIComponent(id)}` })) }, 200, request, env);
    } catch { return error("WORLD_CATALOG_UNAVAILABLE", "The world catalog could not be loaded.", 503, request, env); }
  }
  const match = path.match(/^\/api\/worlds\/([a-z0-9-]+)$/);
  if (match && request.method === "GET") {
    const id = match[1];
    if (!WORLD_IDS.includes(id)) return error("WORLD_NOT_FOUND", "No world exists with that identifier.", 404, request, env);
    try {
      const world = await fetchJson(`${WORLD_BASE_URL}${id}.etx`);
      if (world?.format !== "eternyx-world" || world?.version !== 1 || world?.world?.name == null) return error("INVALID_WORLD_DATA", "The requested world has an invalid data format.", 502, request, env);
      return json({ ok: true, id, world }, 200, request, env);
    } catch { return error("WORLD_UNAVAILABLE", "The requested world could not be loaded.", 503, request, env); }
  }
  return error("NOT_FOUND", "This API route does not exist.", 404, request, env);
}
export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (!url.pathname.startsWith("/api/") && url.pathname !== "/api") return error("NOT_FOUND", "Use the /api endpoints.", 404, request, env);
    return handleApi(request, url, env);
  },
};
