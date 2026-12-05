import Link from "next/link";
import type { GameDefinition } from "@/features/games/types";

interface GameCardProps {
  game: GameDefinition;
}

export function GameCard({ game }: GameCardProps) {
  return (
    <Link
      href={`/games/${game.slug}`}
      className="group block overflow-hidden rounded-2xl border border-zinc-200 bg-white transition duration-200 hover:-translate-y-1 hover:border-zinc-300 hover:shadow-lg dark:border-zinc-800 dark:bg-zinc-900 dark:hover:border-zinc-700"
    >
      <div className="aspect-[4/3] bg-zinc-100 dark:bg-zinc-800">
        <div className="flex h-full items-center justify-center text-sm text-zinc-400">
          Artwork coming soon
        </div>
      </div>
      <div className="space-y-2 p-4">
        <div className="flex items-center justify-between gap-3">
          <h2 className="font-semibold text-zinc-950 group-hover:text-indigo-600 dark:text-white dark:group-hover:text-indigo-400">
            {game.title}
          </h2>
          <span className="shrink-0 rounded-full bg-zinc-100 px-2 py-1 text-xs font-medium text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300">
            {game.dimension.toUpperCase()}
          </span>
        </div>
        <p className="line-clamp-2 text-sm leading-6 text-zinc-500 dark:text-zinc-400">
          {game.description}
        </p>
      </div>
    </Link>
  );
}
