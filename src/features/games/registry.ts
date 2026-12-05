import type { GameDefinition } from "./types";

/** The single source of truth for games exposed by the platform. */
export const GAME_REGISTRY: GameDefinition[] = [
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
