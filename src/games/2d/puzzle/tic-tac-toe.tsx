 "use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowLeft, Bot, Brain, Crown, RotateCcw, Sparkles, Users, Trophy } from "lucide-react";
import Link from "next/link";

type Mark = "X" | "O";
type Cell = Mark | null;
type Mode = "bot" | "local";
type Result = Mark | "draw" | null;
type Scores = { X: number; O: number; draws: number };

const WIN_LINES = [
  [0, 1, 2], [3, 4, 5], [6, 7, 8],
  [0, 3, 6], [1, 4, 7], [2, 5, 8],
  [0, 4, 8], [2, 4, 6],
] as const;

function getResult(board: Cell[]): Result {
  for (const [a, b, c] of WIN_LINES) {
    if (board[a] && board[a] === board[b] && board[a] === board[c]) return board[a];
  }
  return board.every(Boolean) ? "draw" : null;
}

function minimax(board: Cell[], isBotTurn: boolean, depth = 0): { score: number; index: number } {
  const result = getResult(board);
  if (result === "O") return { score: 10 - depth, index: -1 };
  if (result === "X") return { score: depth - 10, index: -1 };
  if (result === "draw") return { score: 0, index: -1 };

  let best = { score: isBotTurn ? -Infinity : Infinity, index: -1 };
  for (let index = 0; index < board.length; index += 1) {
    if (board[index] !== null) continue;
    board[index] = isBotTurn ? "O" : "X";
    const candidate = minimax(board, !isBotTurn, depth + 1);
    board[index] = null;
    if (isBotTurn ? candidate.score > best.score : candidate.score < best.score) {
      best = { score: candidate.score, index };
    }
  }
  return best;
}

function getBotMove(board: Cell[]): number {
  const copy = [...board];
  return minimax(copy, true).index;
}

const EMPTY_SCORES: Scores = { X: 0, O: 0, draws: 0 };

export function TicTacToe() {
  const [mode, setMode] = useState<Mode>("bot");
  const [board, setBoard] = useState<Cell[]>(Array(9).fill(null));
  const [turn, setTurn] = useState<Mark>("X");
  const [winner, setWinner] = useState<Result>(null);
  const [scores, setScores] = useState<Scores>(EMPTY_SCORES);
  const [round, setRound] = useState(1);
  const [thinking, setThinking] = useState(false);

  const winningLine: readonly number[] = useMemo(() => {
    const line = WIN_LINES.find(([a, b, c]) => winner && winner !== "draw" && board[a] === winner && board[b] === winner && board[c] === winner);
    return line ? [...line] : [];
  }, [board, winner]);

  const applyMove = useCallback((index: number, mark: Mark) => {
    if (board[index] !== null || winner) return;
    const next = [...board];
    next[index] = mark;
    setBoard(next);
    const result = getResult(next);
    if (result) {
      setWinner(result);
      setScores((currentScores) => ({
        ...currentScores,
        X: currentScores.X + (result === "X" ? 1 : 0),
        O: currentScores.O + (result === "O" ? 1 : 0),
        draws: currentScores.draws + (result === "draw" ? 1 : 0),
      }));
      setThinking(false);
    } else {
      setTurn(mark === "X" ? "O" : "X");
    }
  }, [board, winner]);

  useEffect(() => {
    if (mode !== "bot" || turn !== "O" || winner || board.every(Boolean)) return;
    setThinking(true);
    const timer = window.setTimeout(() => {
      const move = getBotMove(board);
      if (move >= 0) applyMove(move, "O");
    }, 480);
    return () => window.clearTimeout(timer);
  }, [applyMove, board, mode, turn, winner]);

  function handleCellClick(index: number) {
    if (board[index] !== null || winner || thinking || (mode === "bot" && turn === "O")) return;
    applyMove(index, turn);
  }

  function resetRound() {
    setBoard(Array(9).fill(null));
    setWinner(null);
    setTurn("X");
    setThinking(false);
    setRound((value) => value + 1);
  }

  function changeMode(nextMode: Mode) {
    setMode(nextMode);
    setBoard(Array(9).fill(null));
    setWinner(null);
    setTurn("X");
    setThinking(false);
    setScores(EMPTY_SCORES);
    setRound(1);
  }

  const status = winner === "draw"
    ? "It's a draw!"
    : winner
      ? mode === "bot" && winner === "O" ? "Bot takes this round" : `${winner === "X" ? "Player 1" : mode === "bot" ? "Bot" : "Player 2"} wins!`
      : thinking
        ? "Bot is thinking..."
        : mode === "bot"
          ? turn === "X" ? "Your move" : "Bot's turn"
          : turn === "X" ? "Player 1's turn" : "Player 2's turn";

  return (
    <main className="relative min-h-screen overflow-hidden bg-[#080b16] text-white selection:bg-violet-500/30">
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
        <div className="absolute -left-40 -top-40 h-[28rem] w-[28rem] rounded-full bg-violet-600/15 blur-[120px]" />
        <div className="absolute -right-40 top-1/3 h-[32rem] w-[32rem] rounded-full bg-cyan-500/10 blur-[130px]" />
        <div className="absolute inset-0 opacity-[0.12] [background-image:linear-gradient(rgba(255,255,255,.08)_1px,transparent_1px),linear-gradient(90deg,rgba(255,255,255,.08)_1px,transparent_1px)] [background-size:48px_48px]" />
      </div>

      <div className="relative mx-auto flex min-h-screen w-full max-w-6xl flex-col px-4 pb-10 pt-6 sm:px-6 lg:px-8">
        <header className="flex items-center justify-between">
          <Link href="/games" className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.04] px-4 py-2.5 text-sm font-medium text-slate-300 transition hover:border-white/20 hover:bg-white/[0.08] hover:text-white">
            <ArrowLeft size={16} /> All games
          </Link>
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.22em] text-slate-500">
            <span className="h-2 w-2 rounded-full bg-emerald-400 shadow-[0_0_12px_rgba(52,211,153,.8)]" /> Ready to play
          </div>
        </header>

        <section className="mx-auto w-full max-w-4xl flex-1 py-10 sm:py-14">
          <div className="mb-8 text-center">
            <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="mb-4 inline-flex items-center gap-2 rounded-full border border-violet-400/20 bg-violet-400/10 px-3.5 py-1.5 text-xs font-semibold tracking-wide text-violet-200">
              <Sparkles size={14} /> CLASSIC GAME. NEXT-LEVEL PLAY.
            </motion.div>
            <motion.h1 initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.06 }} className="text-4xl font-black tracking-tight sm:text-6xl">
              Tic Tac <span className="bg-gradient-to-r from-violet-300 via-fuchsia-300 to-cyan-300 bg-clip-text text-transparent">Toe.</span>
            </motion.h1>
            <p className="mx-auto mt-3 max-w-lg text-sm leading-6 text-slate-400 sm:text-base">
              Three in a row. One sharp mind. Choose your opponent and make every move count.
            </p>
          </div>

          <div className="mx-auto grid max-w-3xl gap-5 lg:grid-cols-[minmax(0,1fr)_260px]">
            <section className="rounded-[2rem] border border-white/10 bg-white/[0.045] p-4 shadow-2xl shadow-black/30 backdrop-blur-xl sm:p-6">
              <div className="mb-5 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-slate-500">Game mode</p>
                  <div className="mt-2 inline-flex rounded-xl border border-white/10 bg-black/20 p-1">
                    <button type="button" onClick={() => changeMode("bot")} aria-pressed={mode === "bot"} className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-2.5 text-sm font-semibold transition ${mode === "bot" ? "bg-violet-500 text-white shadow-lg shadow-violet-950/40" : "text-slate-400 hover:text-white"}`}>
                      <Bot size={16} /> VS Bot
                    </button>
                    <button type="button" onClick={() => changeMode("local")} aria-pressed={mode === "local"} className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-2.5 text-sm font-semibold transition ${mode === "local" ? "bg-violet-500 text-white shadow-lg shadow-violet-950/40" : "text-slate-400 hover:text-white"}`}>
                      <Users size={16} /> 2 Players
                    </button>
                  </div>
                </div>
                <div className="flex items-center gap-2 self-start rounded-xl border border-white/10 bg-black/20 px-3.5 py-2.5 sm:self-auto">
                  <span className="text-xs text-slate-500">ROUND</span>
                  <span className="font-mono text-sm font-bold text-white">{String(round).padStart(2, "0")}</span>
                </div>
              </div>

              <div className="mb-4 flex items-center justify-between rounded-2xl border border-white/10 bg-black/20 px-4 py-3">
                <div className="flex items-center gap-3">
                  <div className={`flex h-10 w-10 items-center justify-center rounded-xl text-lg font-black ${turn === "X" && !winner ? "bg-cyan-400/15 text-cyan-300 ring-1 ring-cyan-300/30" : "bg-white/5 text-slate-500"}`}>X</div>
                  <div>
                    <p className="text-sm font-semibold text-white">{mode === "bot" ? "You" : "Player 1"}</p>
                    <p className="text-xs text-slate-500">Crosses</p>
                  </div>
                </div>
                <div className="text-center">
                  <p className="font-mono text-2xl font-black tabular-nums">{scores.X}<span className="mx-2 text-sm font-medium text-slate-600">:</span>{scores.O}</p>
                  <p className="text-[10px] font-semibold uppercase tracking-widest text-slate-600">Score</p>
                </div>
                <div className="flex items-center gap-3 text-right">
                  <div>
                    <p className="text-sm font-semibold text-white">{mode === "bot" ? "AI Bot" : "Player 2"}</p>
                    <p className="text-xs text-slate-500">Noughts</p>
                  </div>
                  <div className={`flex h-10 w-10 items-center justify-center rounded-xl text-lg font-black ${turn === "O" && !winner ? "bg-violet-400/15 text-violet-300 ring-1 ring-violet-300/30" : "bg-white/5 text-slate-500"}`}>O</div>
                </div>
              </div>

              <div className="mb-4 flex items-center justify-between px-1">
                <div className="flex items-center gap-2">
                  <span className={`h-2 w-2 rounded-full ${winner ? "bg-amber-300" : thinking ? "animate-pulse bg-violet-300" : "bg-emerald-400"}`} />
                  <AnimatePresence mode="wait">
                    <motion.p key={status} initial={{ opacity: 0, y: 5 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -5 }} className="text-sm font-semibold text-slate-200">{status}</motion.p>
                  </AnimatePresence>
                </div>
                {winner && <span className="text-xs font-medium text-amber-200">Round complete</span>}
              </div>

              <div className="grid grid-cols-3 gap-2.5 sm:gap-3" role="group" aria-label="Tic Tac Toe board">
                {board.map((cell, index) => {
                  const isWinningCell = winningLine.includes(index);
                  return (
                    <motion.button
                      key={index}
                      type="button"
                      whileHover={!cell && !winner && !thinking ? { scale: 1.025, y: -2 } : undefined}
                      whileTap={!cell && !winner && !thinking ? { scale: 0.96 } : undefined}
                      onClick={() => handleCellClick(index)}
                      disabled={Boolean(cell) || Boolean(winner) || thinking || (mode === "bot" && turn === "O")}
                      aria-label={`Cell ${index + 1}${cell ? `, ${cell === "X" ? "X" : "O"}` : ", empty"}`}
                      className={`relative aspect-square overflow-hidden rounded-2xl border transition-colors duration-200 sm:rounded-3xl ${isWinningCell ? "border-emerald-300/60 bg-emerald-400/15 shadow-[0_0_35px_rgba(52,211,153,.12)]" : "border-white/10 bg-[#11182a]/90 hover:border-violet-300/40 hover:bg-[#171f35]"} ${cell || winner || thinking ? "cursor-default" : "cursor-pointer"}`}
                    >
                      <span className="absolute inset-0 bg-gradient-to-br from-white/[0.035] to-transparent" />
                      <AnimatePresence>
                        {cell && (
                          <motion.span
                            initial={{ opacity: 0, scale: 0.4, rotate: -18 }}
                            animate={{ opacity: 1, scale: 1, rotate: 0 }}
                            exit={{ opacity: 0, scale: 0.5 }}
                            transition={{ type: "spring", stiffness: 300, damping: 18 }}
                            className={`relative z-10 inline-block text-5xl font-black leading-none sm:text-7xl ${cell === "X" ? "text-cyan-300 drop-shadow-[0_0_18px_rgba(103,232,249,.25)]" : "text-violet-300 drop-shadow-[0_0_18px_rgba(196,181,253,.25)]"}`}
                          >{cell}</motion.span>
                        )}
                      </AnimatePresence>
                      {!cell && !winner && !(mode === "bot" && turn === "O") && <span className="relative z-10 text-2xl font-light text-white/10 transition group-hover:text-white/30">+</span>}
                    </motion.button>
                  );
                })}
              </div>

              <div className="mt-5 flex flex-col gap-3 sm:flex-row">
                <button type="button" onClick={resetRound} className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-violet-500 to-indigo-500 px-5 py-3.5 text-sm font-bold text-white shadow-lg shadow-violet-950/40 transition hover:brightness-110 active:scale-[.99]">
                  <RotateCcw size={16} /> {winner ? "Play next round" : "Restart round"}
                </button>
                <button type="button" onClick={() => { changeMode(mode); }} className="inline-flex items-center justify-center gap-2 rounded-xl border border-white/10 bg-white/[0.04] px-5 py-3.5 text-sm font-semibold text-slate-300 transition hover:bg-white/[0.08] hover:text-white">
                  <RotateCcw size={15} /> Reset scores
                </button>
              </div>
            </section>

            <aside className="flex flex-col gap-4">
              <div className="rounded-[1.75rem] border border-white/10 bg-white/[0.045] p-5 backdrop-blur-xl">
                <div className="mb-4 flex items-center gap-2 text-violet-200">
                  <Trophy size={17} />
                  <h2 className="text-sm font-bold">Match stats</h2>
                </div>
                <div className="space-y-3">
                  <div className="flex items-center justify-between rounded-xl bg-black/20 px-3.5 py-3">
                    <span className="text-sm text-slate-400">Rounds played</span><span className="font-mono font-bold">{scores.X + scores.O + scores.draws}</span>
                  </div>
                  <div className="flex items-center justify-between rounded-xl bg-black/20 px-3.5 py-3">
                    <span className="text-sm text-slate-400">Draws</span><span className="font-mono font-bold text-amber-200">{scores.draws}</span>
                  </div>
                  <div className="flex items-center justify-between rounded-xl bg-black/20 px-3.5 py-3">
                    <span className="text-sm text-slate-400">Win rate · X</span><span className="font-mono font-bold text-cyan-200">{scores.X + scores.O + scores.draws ? Math.round((scores.X / (scores.X + scores.O + scores.draws)) * 100) : 0}%</span>
                  </div>
                </div>
              </div>

              <div className="rounded-[1.75rem] border border-violet-300/15 bg-gradient-to-br from-violet-500/10 to-cyan-500/5 p-5">
                <div className="mb-3 flex items-center gap-2 text-violet-200">
                  <Brain size={17} />
                  <h2 className="text-sm font-bold">Your challenge</h2>
                </div>
                <p className="text-sm leading-6 text-slate-400">
                  {mode === "bot"
                    ? "The AI plays strategically and never misses a winning opportunity. Can you force a draw?"
                    : "Take turns on the same device. The first player to connect three marks wins."}
                </p>
                <div className="mt-4 flex items-center gap-2 text-xs font-semibold text-slate-300">
                  <Crown size={14} className="text-amber-300" /> {mode === "bot" ? "Unbeatable AI opponent" : "Local multiplayer"}
                </div>
              </div>

              <div className="rounded-[1.75rem] border border-white/10 bg-white/[0.035] p-5">
                <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-slate-500">How to play</p>
                <ol className="mt-3 space-y-2.5 text-sm text-slate-400">
                  <li className="flex gap-3"><span className="font-mono text-violet-300">01</span> Choose Bot or 2 Players.</li>
                  <li className="flex gap-3"><span className="font-mono text-violet-300">02</span> Tap any empty square.</li>
                  <li className="flex gap-3"><span className="font-mono text-violet-300">03</span> Connect three marks to win.</li>
                </ol>
              </div>
            </aside>
          </div>
        </section>
        <footer className="pb-2 text-center text-xs text-slate-600">A little strategy goes a long way. Built for the love of games.</footer>
      </div>
    </main>
  );
}
