# Game implementation conventions

## Directory layout

- `2d/` contains games rendered with Phaser or a lightweight custom Canvas implementation.
- `3d/` contains games rendered with Three.js / React Three Fiber.
- Within each dimension, place games in a genre folder (for example, `2d/arcade/space-runner/`).
- Each game should own its scenes/components, hooks, configuration, assets, and game-specific types.

## Runtime rules

1. Keep game code isolated from the platform shell and catalog.
2. Initialize Phaser and Three.js only in client components, after the component mounts.
3. Clean up engine instances, animation loops, event listeners, and audio when a game unmounts.
4. Keep simulation updates out of React render paths; use the engine loop or refs for high-frequency state.
5. Expose only serializable game metadata through the catalog registry.
6. Avoid importing a game's heavy engine bundle into pages that do not render that game. Prefer dynamic imports at the game boundary.

## Adding a game

1. Create a uniquely named folder under the correct dimension and genre.
2. Implement the game and its cleanup lifecycle.
3. Add a typed entry to `src/features/games/registry.ts`.
4. Confirm the category exists in `src/features/games/categories.ts`.
5. Verify the game route, responsive layout, keyboard/touch controls, and production build.
