# ETERYNX — OpenCode project instructions

You are contributing to ETERYNX, an independent, browser-first programmable 3D multiverse.

## Product principles

- Build real, working features. Do not add placeholder screens, fake controls, TODO-only implementations, or claim features that do not exist.
- Keep the project independent: do not couple it to AtDev, Zenthra, or another operating system or ecosystem.
- Preserve the versioned `.etx` world format and maintain backward compatibility when extending it. If a breaking format change is unavoidable, introduce a new format version and a migration path.
- The first supported runtime is the browser on desktop and Android. Keep touch and keyboard interactions usable.
- Multiplayer, hosted persistence, VR, accounts, and native packages are not implemented unless the code proves otherwise. Never describe planned capabilities as available.

## Current architecture

- `src/main.js`: Three.js scene, world construction, camera/player controls, import/export.
- `src/style.css`: responsive interface and HUD.
- `public/worlds/*.etx`: bundled world documents.
- `index.html`: browser entry point.
- Vite builds the web runtime into `dist/`.

## Engineering rules

- Use JavaScript ES modules and the existing Three.js + Vite stack unless a concrete requirement justifies changing it.
- Keep rendering, world-format validation, input handling, and UI concerns separated as the codebase grows.
- Validate all imported world data before adding it to the scene. Treat imported files as untrusted input: check types, finite numeric values, array lengths, and reasonable resource limits.
- Do not insert untrusted world strings with `innerHTML`. Prefer `textContent` or safe DOM construction.
- Dispose of Three.js geometries, materials, textures, and event listeners when replacing or destroying worlds.
- Avoid unbounded object creation and expensive per-frame allocations. Keep mobile performance in mind.
- Keep controls accessible: visible labels, keyboard support, touch targets, and reduced-motion consideration where applicable.
- Do not add secrets, API keys, tokens, or private credentials to the repository.
- Do not run destructive shell commands or publish releases without explicit user approval.

## Verification

- Install dependencies with `npm install`.
- Create a production build with `npm run build`.
- If tests are added, run them and include regression coverage for world parsing, importing, exporting, and controls.
- Report what was actually executed. Never claim a build or test passed unless its output confirms it.

## Contribution workflow

1. Inspect the existing implementation before editing.
2. Make the smallest complete change that solves the requested task.
3. Update documentation when behavior or the .etx format changes.
4. Run the relevant checks.
5. Summarize changed files, behavior, checks run, and any remaining limitations.
