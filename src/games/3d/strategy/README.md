# 3D Chess

A client-only Three.js chess arena powered by chess.js.

## Modules

- `chess-game.tsx`: full-screen HUD, game lifecycle, local/bot modes, promotions, move history, and synthesized audio.
- `chess-scene.ts`: WebGL scene, procedural LatheGeometry pieces, PBR materials, raycasting, camera controls, highlights, and capture effects.
- `chess-engine.ts`: chess.js rule integration, material and piece-square evaluation, alpha-beta search, and board view models.

The Three.js scene is initialized after mount and disposed on unmount. All legal move generation and terminal-state detection are delegated to chess.js. The AI searches in a scheduled task with alpha-beta pruning and bounded difficulty depths.
