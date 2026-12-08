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

## GitHub creator accounts (first integration)

ETERYNX includes a GitHub OAuth sign-in flow and a creator workspace in the Multiverse Hub. The first repository connector lists and connects **public repositories** and stores each user's connected-repository list in Cloudflare KV. OAuth requests only `read:user user:email`; it does not request broad repository write access.

### Cloudflare Worker configuration

Create a KV namespace named for example `ETERYNX_WORLDS`, then bind it to the Worker as **WORLDS_KV**. Configure these Worker secrets/variables:

- `GITHUB_CLIENT_ID` — OAuth App client ID.
- `GITHUB_CLIENT_SECRET` — OAuth App client secret (secret, never put it in frontend code).
- `FRONTEND_URL` — `https://reaccionador2jeje.github.io/ETERYNX`.
- `FRONTEND_ORIGIN` — `https://reaccionador2jeje.github.io`.

In GitHub Developer Settings, create an OAuth App with callback URL:
`https://eterynx.cristopheriguaran-7.workers.dev/api/auth/github/callback`.

The Worker health endpoint reports whether the OAuth variables and KV binding are present. Sessions expire after seven days. The browser stores only an opaque session identifier in session storage; GitHub access tokens remain in KV.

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
