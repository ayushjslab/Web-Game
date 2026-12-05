# Game engine integrations

Engine-specific bootstrapping belongs in this directory.

- Phaser is the default choice for 2D arcade, platformer, puzzle, and racing games.
- Three.js with React Three Fiber is the default choice for interactive 3D scenes.
- Use dynamic imports and client-only components for browser rendering engines.
- Keep engine configuration reusable, but keep game-specific scenes and systems inside each game's folder.
