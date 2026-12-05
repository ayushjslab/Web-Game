import type { GameCategory } from "./types";

export const GAME_CATEGORIES: GameCategory[] = [
  { slug: "arcade", title: "Arcade", description: "Quick-to-learn games built around high scores and replayability.", dimension: "2d" },
  { slug: "puzzle", title: "Puzzle", description: "Logic, pattern recognition, and brain-teasing challenges.", dimension: "2d" },
  { slug: "platformer", title: "Platformer", description: "Jump, run, and explore side-scrolling worlds.", dimension: "2d" },
  { slug: "racing", title: "Racing", description: "Race against the clock or compete on the track." },
  { slug: "sports", title: "Sports", description: "Accessible takes on popular sports and competitions.", dimension: "2d" },
  { slug: "adventure", title: "Adventure", description: "Explore immersive worlds and complete objectives.", dimension: "3d" },
  { slug: "simulation", title: "Simulation", description: "Interactive experiences inspired by real-world systems.", dimension: "3d" },
];

export function getGameCategory(slug: string): GameCategory | undefined {
  return GAME_CATEGORIES.find((category) => category.slug === slug);
}
