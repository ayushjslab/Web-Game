import type { GameDefinition } from "./types";

/** The single source of truth for games exposed by the platform. */
export const GAME_REGISTRY: GameDefinition[] = [
  {
    slug: "neon-apex",
    title: "Neon Apex",
    description: "Race through a neon-lit highway, dodge traffic, collect credits, and unleash nitro in this arcade racing challenge.",
    category: "racing",
    dimension: "3d",
    engine: "custom",
    status: "available",
    thumbnail: "/games/neon-apex.svg",
    featured: true,
    tags: ["racing", "arcade", "cars", "nitro", "high-score", "3d"],
  },

  {
    slug: "subway-runner",
    title: "Metro Dash 3D",
    description: "Sprint through a sunlit railway city, dodge oncoming trains, collect coins, and activate powerful upgrades.",
    category: "arcade",
    dimension: "3d",
    engine: "three",
    status: "available",
    thumbnail: "/games/subway-runner.svg",
    featured: true,
    tags: ["endless-runner", "arcade", "3d", "obstacles", "power-ups"],
  },

  {
    slug: "tic-tac-toe",
    title: "Tic Tac Toe",
    description: "Challenge an unbeatable AI or play head-to-head with a friend.",
    category: "puzzle",
    dimension: "2d",
    engine: "custom",
    status: "available",
    thumbnail: "/games/tic-tac-toe.webp",
    featured: true,
    tags: ["strategy", "classic", "multiplayer"],
  },
  {
    slug: "chess-3d",
    title: "3D Chess",
    description: "A cinematic Three.js chess arena with full chess rules, local multiplayer, and an adaptive AI opponent.",
    category: "puzzle",
    dimension: "3d",
    engine: "three",
    status: "available",
    thumbnail: "/games/chess-3d.webp",
    featured: true,
    tags: ["chess", "strategy", "3d", "ai", "multiplayer"],
  },
];

export function getGameBySlug(slug: string): GameDefinition | undefined {
  return GAME_REGISTRY.find((game) => game.slug === slug);
}

export function getGamesByCategory(category: string): GameDefinition[] {
  return GAME_REGISTRY.filter((game) => game.category === category);
}

export function getFeaturedGames(): GameDefinition[] {
  return GAME_REGISTRY.filter((game) => game.featured);
}
