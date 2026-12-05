import type { Metadata } from "next";
import { TicTacToe } from "@/games/2d/puzzle/tic-tac-toe";

export const metadata: Metadata = {
  title: "Tic Tac Toe",
  description: "Play a modern Tic Tac Toe game against an unbeatable AI bot or challenge a friend in local two-player mode.",
};

export default function TicTacToePage() {
  return <TicTacToe />;
}
