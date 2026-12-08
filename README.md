# ETERYNX

**A programmable multiverse platform.** Discover, create, import, export and explore independent 3D worlds.

## Platform 0.2

ETERYNX now opens in a Multiverse Hub instead of dropping visitors into a single demo world.

- **World directory:** browse multiple bundled worlds from a central hub.
- **World Creator:** create a new procedural world and keep it in your local library.
- **Personal library:** imported and created worlds are saved in this browser using local storage.
- **ETX portability:** import and export individual `.etx` world files.
- **3D runtime:** explore worlds in first person on desktop and mobile browsers.
- **Multiverse portals:** each bundled world has a working portal to the next world; approach the portal and press `E` to travel.
- **OpenCode support:** project instructions, specialist agents and development commands are included.

## Run locally

```bash
npm install
npm run dev
```

Build with `npm run build`.

## Controls

- Desktop: WASD / arrow keys; click the world to capture the mouse; Shift to move faster; approach a glowing portal and press `E` to travel; Esc releases pointer lock.
- Mobile: on-screen joystick to move and drag the scene to look around.
- Use **Worlds** to return to the hub, **Create World** to make a world, and Import / Export to exchange `.etx` files.

## World format

An `.etx` file is UTF-8 JSON with `format: "eternyx-world"`, `version: 1` and a `world` object. The bundled directory is `public/worlds/index.json`.

## GitHub creator accounts

ETERYNX includes a GitHub creator workspace. Users authorize through **GitHub OAuth Device Flow**: ETERYNX displays a short code, the user approves it on GitHub, and the Worker completes the session. This flow does **not** use a GitHub Client Secret.

The first repository connector supports **public repositories** and stores connected-repository lists in Cloudflare KV. It requests only `read:user user:email`; it does not request broad repository write access.

### One-time GitHub setup

1. In GitHub Developer Settings, create an OAuth App named `ETERYNX Worlds`.
2. Set the homepage URL to `https://reaccionador2jeje.github.io/ETERYNX/`.
3. Enable **Enable Device Flow** in the OAuth App settings.
4. Copy the OAuth App **Client ID**. It is a public identifier, not a secret.
5. Add `GITHUB_CLIENT_ID` as a plain-text Worker variable once. Keep it in `worker/wrangler.jsonc` so future deployments preserve it.
6. Keep the existing `WORLDS_KV` binding, `FRONTEND_URL` and `FRONTEND_ORIGIN` settings.

No callback URL or `GITHUB_CLIENT_SECRET` is required for Device Flow. Do not place access tokens in source code. The Worker stores GitHub access tokens in KV; the browser stores only an opaque session identifier. Sessions expire after seven days.

The health endpoint reports whether the public Client ID and KV session store are configured.

**Private repositories are not enabled in this first connector.** They will be added using a dedicated ETERYNX GitHub App with repository-level installation permissions, rather than requesting broad account-wide `repo` access.

## Current boundaries

The hub, bundled directory, local personal library, procedural world creation and local file exchange work in the browser. Cloud accounts, cross-device cloud saves, user-published public worlds, live multiplayer, moderation, VR and native apps are not implemented yet.

## License

MIT

## OpenCode development assistant

- `AGENTS.md` contains project engineering instructions.
- `opencode.jsonc` configures the project.
- `.opencode/agents/` contains the reviewer and architect agents.
- `.opencode/commands/` contains `/eternyx-audit` and `/eternyx-feature`.

Open the repository folder in OpenCode and configure a model/provider in your own OpenCode setup.
