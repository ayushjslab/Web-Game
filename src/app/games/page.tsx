import Link from "next/link";
import type { Metadata } from "next";
import { GAME_CATEGORIES } from "@/features/games/categories";
import { GAME_REGISTRY } from "@/features/games/registry";
import { GameCard } from "@/components/games/game-card";

export const metadata: Metadata = {
  title: "All Games",
  description: "Browse free online games by category and game type.",
};

export default function GamesPage() {
  return (
    <main className="mx-auto w-full max-w-7xl px-6 py-12">
      <div className="mb-10 space-y-3">
        <p className="text-sm font-semibold uppercase tracking-[0.2em] text-indigo-600 dark:text-indigo-400">
          Game library
        </p>
        <h1 className="text-4xl font-bold tracking-tight text-zinc-950 dark:text-white">
          Explore games
        </h1>
        <p className="max-w-2xl text-zinc-600 dark:text-zinc-400">
          Browse the library by genre. New games appear here as they are implemented
          and added to the game registry.
        </p>
      </div>

      <section aria-labelledby="categories-heading" className="mb-12">
        <h2 id="categories-heading" className="mb-4 text-xl font-semibold text-zinc-950 dark:text-white">
          Categories
        </h2>
        <div className="flex flex-wrap gap-3">
          {GAME_CATEGORIES.map((category) => (
            <Link
              key={category.slug}
              href={`/categories/${category.slug}`}
              className="rounded-full border border-zinc-200 px-4 py-2 text-sm font-medium text-zinc-700 transition hover:border-indigo-300 hover:text-indigo-600 dark:border-zinc-800 dark:text-zinc-300 dark:hover:border-indigo-700 dark:hover:text-indigo-400"
            >
              {category.title}
            </Link>
          ))}
        </div>
      </section>

      <section aria-labelledby="all-games-heading">
        <div className="mb-5 flex items-end justify-between gap-4">
          <h2 id="all-games-heading" className="text-xl font-semibold text-zinc-950 dark:text-white">
            All games
          </h2>
          <span className="text-sm text-zinc-500">{GAME_REGISTRY.length} games</span>
        </div>

        {GAME_REGISTRY.length > 0 ? (
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {GAME_REGISTRY.map((game) => <GameCard key={game.slug} game={game} />)}
          </div>
        ) : (
          <div className="rounded-2xl border border-dashed border-zinc-300 px-6 py-16 text-center dark:border-zinc-700">
            <h3 className="text-lg font-semibold text-zinc-900 dark:text-white">
              Your game library starts here
            </h3>
            <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-zinc-500 dark:text-zinc-400">
              No games have been added yet. Your first game will appear here after
              it is implemented and registered.
            </p>
          </div>
        )}
      </section>
    </main>
  );
}
