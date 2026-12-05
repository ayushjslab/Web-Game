export type GameDimension = "2d" | "3d";
export type GameEngine = "phaser" | "three" | "custom";
export type GameStatus = "available" | "coming-soon";

export interface GameDefinition {
  slug: string;
  title: string;
  description: string;
  category: string;
  dimension: GameDimension;
  engine: GameEngine;
  status: GameStatus;
  thumbnail: string;
  featured?: boolean;
  tags?: string[];
}

export interface GameCategory {
  slug: string;
  title: string;
  description: string;
  dimension?: GameDimension;
}
