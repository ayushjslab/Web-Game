import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getGameBySlug } from "@/features/games/registry";

interface GamePageProps {
  params: Promise<{ slug: string }>;
}

async function GameContent({ params }: GamePageProps) {
  const { slug } = await params;
  const game = getGameBySlug(slug);
  if (!game) notFound();

  return (
    <>
      <h1 className="text-3xl font-bold text-zinc-950 dark:text-white">{game.title}</h1>
      <p className="mt-3 text-zinc-600 dark:text-zinc-400">{game.description}</p>
      <div className="mt-8 flex min-h-[420px] items-center justify-center rounded-2xl border border-zinc-200 bg-zinc-50 dark:border-zinc-800 dark:bg-zinc-900">
        <p className="text-sm text-zinc-500">The game runtime will be mounted here.</p>
      </div>
    </>
  );
}

export default function GamePage({ params }: GamePageProps) {
  return (
    <main className="mx-auto flex min-h-[60vh] w-full max-w-7xl flex-col px-6 py-12">
      <Link href="/games" className="mb-8 text-sm font-medium text-indigo-600 hover:text-indigo-500 dark:text-indigo-400">
        ← Back to games
      </Link>
      <Suspense fallback={<div className="min-h-[420px] animate-pulse rounded-2xl bg-zinc-100 dark:bg-zinc-900" />}>
        <GameContent params={params} />
      </Suspense>
    </main>
  );
}
