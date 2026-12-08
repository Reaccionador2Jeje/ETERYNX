# ETERYNX Local Agent Bridge

The bridge is an OPTIONAL advanced feature for connecting hosted ETERYNX AI Studio to supported coding-agent CLIs running on your own computer. Regular ETERYNX users do not need to install it, start it, or enter a token. The normal assistant handoff opens the provider website and uses the user's own provider account. The bridge does not run on GitHub Pages or Cloudflare.

## Requirements

- Linux (Lubuntu) and Node.js 20 or newer.
- The ETERYNX repository cloned locally.
- At least one supported CLI installed and authenticated: OpenCode (opencode), Claude Code (claude), GitHub Copilot CLI (copilot), or OpenAI Codex CLI (codex).
- Google Antigravity is available as an external handoff only; this bridge does not pretend it has a supported generic CLI.

Install and sign in to each agent using that provider's official instructions. The bridge detects executables on PATH; it does not install agents or handle provider credentials.

## Start on Lubuntu

From the root of your local ETERYNX clone:

    node tools/local-agent-bridge/server.mjs

Keep this terminal open. The bridge binds only to 127.0.0.1:4179, prints a one-time token, and lists detected CLIs. In the hosted ETERYNX editor, open AI Studio, paste the token into Local security token, leave the address as http://127.0.0.1:4179, and select Connect local bridge.

Write a task in AI Studio and choose Run task locally. Every task pauses in the terminal and requires you to type exactly YES before the agent starts. The task and current .etx world context are sent to the local process.

## Security and limitations

- The server listens on loopback only; it is not a public internet service.
- A random token is generated each time the bridge starts. It is shown only in the terminal and is not saved by the web editor.
- Browser requests are restricted to the ETERYNX GitHub Pages origin and local Vite development origins.
- The bridge starts processes with argument arrays and shell disabled; it does not accept arbitrary command names or working directories.
- The child process receives a limited environment rather than every environment variable from your shell.
- Tasks are limited to 20,000 characters. Captured output is bounded and task state exists only in bridge memory.
- Codex is launched with its workspace-write sandbox. Other agents use their own CLI permission systems; inspect their permission prompts and review file changes. The terminal approval authorizes starting the agent, not blindly accepting every later tool action.
- The bridge does not deploy, publish releases, or commit changes for you.
- Do not paste the bridge token into public chats or share it. Stop the bridge with Ctrl+C when finished.

This is a local development bridge, not a hosted AI inference API. Provider usage, account requirements, and CLI availability are controlled by each provider.
