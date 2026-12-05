# Web Game

A browser-based game platform built with Next.js, React, TypeScript, and Tailwind CSS. The project is structured to support a growing catalog of 2D and 3D games.

## Getting started

```bash
npm install
npm run dev
```

Open http://localhost:3000.

## Project structure

```text
src/
├── app/                  # Next.js App Router pages and layouts
│   ├── categories/       # Category landing pages
│   └── games/            # Game catalog and individual game routes
├── components/games/     # Shared game UI components
├── features/games/       # Catalog data, category definitions, registry
├── games/
│   ├── 2d/               # 2D game implementations, grouped by genre
│   └── 3d/               # 3D game implementations, grouped by genre
├── lib/                  # Shared utilities and engine helpers
└── types/                # Shared application types
```

## Game organization

- Put each game in its own folder under the appropriate 2D or 3D genre.
- Keep game-specific rendering, input, physics, and assets inside that game's folder.
- Put reusable platform UI and catalog logic in `components/` and `features/`, not inside individual games.
- Register a game in the central game registry before exposing it in the catalog.
- Load browser-only engines (Phaser and Three.js) from client components; do not initialize them during server rendering.

See [src/games/README.md](src/games/README.md) for implementation conventions.

## Useful scripts

- `npm run dev` — start the development server
- `npm run build` — create a production build
- `npm run lint` — run ESLint
- `npm run typecheck` — run TypeScript checks
