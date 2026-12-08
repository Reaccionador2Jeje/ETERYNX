# ETERYNX

**A programmable multiverse.** Create, explore, save and share independent 3D worlds.

ETERYNX is an experimental, cross-platform world runtime. The first milestone is a browser-first explorer that runs on desktop and Android browsers without a native installation.

## ETERYNX 0.1.0

- Real-time 3D scene rendered with Three.js and WebGL.
- Procedural Genesis world with terrain, structures, lighting and atmosphere.
- First-person exploration with keyboard, touch joystick and look controls.
- Versioned `.etx` world files.
- Import and export worlds locally; no account or server required.
- Responsive interface for desktop and mobile.

## Run locally

```bash
npm install
npm run dev
```

For a production build: `npm run build`.

## Controls

- Desktop: WASD to move, click the world to capture the mouse, Shift to move faster, Esc to release.
- Mobile: use the on-screen joystick to move and drag the view area to look around.
- Use the toolbar to import or export `.etx` worlds.

## World format

An `.etx` file is UTF-8 JSON with `format: "eternyx-world"` and a versioned `world` object. See `public/worlds/genesis.etx`.

## Architecture

- `src/engine`: world loading, scene construction and player controller.
- `src/ui`: interface and input handling.
- `public/worlds`: bundled sample worlds.

## Development status

ETERYNX 0.1.0 is a local-first prototype. Multiplayer synchronization, accounts, hosted persistence, VR and native Android/desktop packages are future milestones, not claimed features.

## License

MIT

## OpenCode development assistant

This repository includes project-level OpenCode configuration:

- `AGENTS.md`: shared engineering rules and architecture context.
- `opencode.jsonc`: project configuration using the official OpenCode schema.
- `.opencode/agents/eternyx-reviewer.md`: read-only code and security reviewer.
- `.opencode/agents/eternyx-architect.md`: architecture specialist.
- `.opencode/commands/eternyx-audit.md`: `/eternyx-audit` review command.
- `.opencode/commands/eternyx-feature.md`: `/eternyx-feature` implementation command.

Open the repository folder with OpenCode and choose a model/provider in your own OpenCode setup. No provider, API key, or paid model is hard-coded in this repository.

Useful commands inside OpenCode:

- `/eternyx-audit` — inspect the project without changing files.
- `/eternyx-feature add a world selection screen` — implement a requested feature.

