import type { Metadata } from "next";
import { ChessGame } from "@/games/3d/strategy/chess-game";

export const metadata: Metadata = {
  title: "3D Chess",
  description: "Play cinematic 3D chess against an adaptive AI or a friend. Full chess rules, procedural pieces, and immersive camera controls.",
};

export default function Chess3DPage() {
  return <ChessGame />;
}
