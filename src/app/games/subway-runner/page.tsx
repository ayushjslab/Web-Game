import type { Metadata } from "next";
import { SubwayRunnerGame } from "@/games/3d/subway-runner/subway-runner-game";

export const metadata: Metadata = {
  title: "Metro Dash 3D",
  description: "Sprint through a sunlit railway city, dodge oncoming trains, collect coins and power up in this 3D endless runner.",
};

export default function SubwayRunnerPage() {
  return <SubwayRunnerGame />;
}
