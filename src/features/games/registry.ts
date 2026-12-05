import type { GameDefinition } from "./types";

/** The single source of truth for games exposed by the platform. */
export const GAME_REGISTRY: GameDefinition[] = [];

export function getGameBySlug(slug: string): GameDefinition | undefined {
  return GAME_REGISTRY.find((game) => game.slug === slug);
}

export function getGamesByCategory(category: string): GameDefinition[] {
  return GAME_REGISTRY.filter((game) => game.category === category);
}

export function getFeaturedGames(): GameDefinition[] {
  return GAME_REGISTRY.filter((game) => game.featured);
}
