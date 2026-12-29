# Ashen Duel — Claude Rules

## Repo & Branch
- Repo: `phillukin/soulsgame`. Work on and push to `staging` only; do not touch `main` unless asked.

## Stack & Hosting
- Static HTML/CSS/JS only (no bundler, no build step).
- Preserve exact `<script>` load order, DOM IDs, asset paths (`sfx/`, `background/`, `character/`, `effects/`), and `#dungeon-design-rules`.

## File Map & Load Order
1. `index.html` (markup, `#dungeon-design-rules`, PeerJS, ordered scripts)
2. `css/styles.css`, `css/menus.css`
3. `data/dialogue.json`
4. `js/audio.js` -> `js/assets.js` -> `js/combat-ik.js` -> `js/vfx-special.js` -> `js/lighting.js` -> `js/npc-ai.js` -> `js/cutscene.js` -> `js/net-p2p.js` -> `js/world-story.js` -> `js/ui-modals.js` -> `js/main.js`

## Contracts (Do Not Break)
- `BUILD_VERSION`: `v3.35-ROCKFALL`
- `SAVE_STORAGE_KEY`: `ashen_duel_saves_v1` (keep `migrateSaveX`, `worldV`, and `introEscaped` compatible)
- P2P packet shapes and PeerJS reconnect/heartbeat behavior

## Input & Canvas Invariants
- Gate movement/combat through `gameFlowMode` (`gameplay | dialogue | cutscene | menu`) and `isModalBlockingInput()`, clearing held keys on mode changes.
- Keep `ctx` swaps inside `renderCharacter()` strictly inside `try/finally`.
- Reuse `bodyCv`, `castCv`, `rimCv`, and `darkCv` (resize on `resize()`, never per frame).
- Keep `renderLighting()` toggleable and watch mobile fill-rate/particle counts.

## Cave & Art Rules
- Respect `#dungeon-design-rules`: native aspect ratios, no stretched/squished sprites, no floating cages/rocks, bridges only between solid cliffs.

## Working Style
- Touch ONLY the files named for the current task.
- List planned edits before changing files; keep responses short.
