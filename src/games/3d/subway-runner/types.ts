export type RunnerPowerUp = "jetpack" | "sneakers" | "magnet" | "multiplier";
export type RunnerStatus = "ready" | "running" | "paused" | "crashed";
export type RunnerObstacleKind = "train" | "barrier" | "overhead";

export interface RunnerHudState {
  status: RunnerStatus;
  score: number;
  coins: number;
  distance: number;
  speed: number;
  multiplier: number;
  powerUps: Partial<Record<RunnerPowerUp, number>>;
  hoverboard: boolean;
  highScore: number;
}

export interface RunnerEngineOptions {
  onHud: (state: RunnerHudState) => void;
  onCrash: (score: number, coins: number) => void;
  onStart: () => void;
}
