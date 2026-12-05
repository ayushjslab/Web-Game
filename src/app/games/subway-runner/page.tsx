import type { Metadata } from "next";
import { SubwayRunnerGame } from "@/games/3d/subway-runner/SubwayRunnerGame";

export const metadata: Metadata = {
  title: "Metro Dash 3D",
  description: "Sprint through a cinematic railway city, dodge express trains, collect coins and activate power-ups.",
};

export default function SubwayRunnerPage() {
  return <SubwayRunnerGame />;
}
