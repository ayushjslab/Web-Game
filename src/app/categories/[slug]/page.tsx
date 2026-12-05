import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { GameCard } from "@/components/games/game-card";
import { GAME_CATEGORIES, getGameCategory } from "@/features/games/categories";
import { getGamesByCategory } from "@/features/games/registry";

interface CategoryPageProps {
  params: Promise<{ slug: string }>;
}

export function generateStaticParams() {
  return GAME_CATEGORIES.map((category) => ({ slug: category.slug }));
}

export async function generateMetadata({ params }: CategoryPageProps): Promise<Metadata> {
  const { slug } = await params;
  const category = getGameCategory(slug);
  return {
    title: category ? category.title : "Category not found",
    description: category?.description,
  };
}

async function CategoryContent({ params }: CategoryPageProps) {
  const { slug } = await params;
  const category = getGameCategory(slug);
  if (!category) notFound();

  const games = getGamesByCategory(category.slug);

  return (
    <>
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
    </>
  );
}

export default function CategoryPage({ params }: CategoryPageProps) {
  return (
    <main className="mx-auto w-full max-w-7xl px-6 py-12">
      <Link href="/games" className="text-sm font-medium text-indigo-600 hover:text-indigo-500 dark:text-indigo-400">
        ← All games
      </Link>
      <Suspense fallback={<div className="mt-6 h-40 animate-pulse rounded-2xl bg-zinc-100 dark:bg-zinc-900" />}>
        <CategoryContent params={params} />
      </Suspense>
    </main>
  );
}
