import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { GameCard } from "@/components/games/game-card";
import { getGameCategory } from "@/features/games/categories";
import { getGamesByCategory } from "@/features/games/registry";

interface CategoryPageProps {
  params: Promise<{ slug: string }>;
}

export async function generateMetadata({ params }: CategoryPageProps): Promise<Metadata> {
  const { slug } = await params;
  const category = getGameCategory(slug);
  return {
    title: category ? category.title : "Category not found",
    description: category?.description,
  };
}

export default async function CategoryPage({ params }: CategoryPageProps) {
  const { slug } = await params;
  const category = getGameCategory(slug);
  if (!category) notFound();

  const games = getGamesByCategory(category.slug);

  return (
    <main className="mx-auto w-full max-w-7xl px-6 py-12">
      <Link href="/games" className="text-sm font-medium text-indigo-600 hover:text-indigo-500 dark:text-indigo-400">
        ← All games
      </Link>
      <div className="mb-10 mt-6 space-y-3">
        <p className="text-sm font-semibold uppercase tracking-[0.2em] text-indigo-600 dark:text-indigo-400">
          Game category
        </p>
        <h1 className="text-4xl font-bold tracking-tight text-zinc-950 dark:text-white">
          {category.title}
        </h1>
        <p className="max-w-2xl text-zinc-600 dark:text-zinc-400">{category.description}</p>
      </div>

      {games.length > 0 ? (
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {games.map((game) => <GameCard key={game.slug} game={game} />)}
        </div>
      ) : (
        <div className="rounded-2xl border border-dashed border-zinc-300 px-6 py-14 text-center dark:border-zinc-700">
          <p className="font-medium text-zinc-900 dark:text-white">
            No {category.title.toLowerCase()} games yet
          </p>
          <p className="mt-2 text-sm text-zinc-500 dark:text-zinc-400">
            Games added to this category will be listed here.
          </p>
        </div>
      )}
    </main>
  );
}
