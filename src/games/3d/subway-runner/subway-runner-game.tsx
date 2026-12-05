"use client";

import { useCallback, useEffect, useRef, useState, type PointerEvent } from "react";
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, Pause, Play, RotateCcw, Shield, Sparkles, Zap } from "lucide-react";
import { SubwayRunnerEngine } from "./engine";
import type { RunnerHudState, RunnerPowerUp } from "./types";

const INITIAL_HUD: RunnerHudState = {
  status: "ready", score: 0, coins: 0, distance: 0, speed: 0,
  multiplier: 1, powerUps: {}, hoverboard: false, highScore: 0,
};

const POWER_LABELS: Record<RunnerPowerUp, string> = {
  jetpack: "JETPACK", sneakers: "SUPER SNEAKERS", magnet: "COIN MAGNET", multiplier: "SCORE x2",
};

function formatScore(value: number): string {
  return Math.max(0, value).toLocaleString("en-US").padStart(6, "0");
}

function PowerIcon({ type }: { type: RunnerPowerUp }) {
  if (type === "jetpack") return <Zap size={14} />;
  if (type === "magnet") return <Sparkles size={14} />;
  if (type === "multiplier") return <span className="text-[11px] font-black">x2</span>;
  return <ArrowUp size={14} />;
}

export function SubwayRunnerGame() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const engineRef = useRef<SubwayRunnerEngine | null>(null);
  const pointerRef = useRef<{ x: number; y: number; at: number } | null>(null);
  const lastSpaceRef = useRef(0);
  const [hud, setHud] = useState<RunnerHudState>(INITIAL_HUD);
  const [skin, setSkin] = useState(0);
  const [boardStyle, setBoardStyle] = useState(0);
  const [finalScore, setFinalScore] = useState<number | null>(null);
  const [highScore, setHighScore] = useState(0);

  useEffect(() => {
    const stored = Number(window.localStorage.getItem("subway-runner-high-score") ?? 0);
    setHighScore(Number.isFinite(stored) ? stored : 0);
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const engine = new SubwayRunnerEngine(canvas, {
      onHud: (next) => setHud((current) => ({ ...next, highScore: Math.max(current.highScore, highScore) })),
      onCrash: (score) => {
        setFinalScore(score);
        setHighScore((current) => {
          const next = Math.max(current, score);
          window.localStorage.setItem("subway-runner-high-score", String(next));
          return next;
        });
      },
      onStart: () => setFinalScore(null),
    });
    engineRef.current = engine;
    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  const start = useCallback(() => {
    engineRef.current?.getAudio().unlock();
    engineRef.current?.start();
    setFinalScore(null);
  }, []);

  const togglePause = useCallback(() => {
    engineRef.current?.pause();
  }, []);

  const restart = useCallback(() => {
    engineRef.current?.restart();
    engineRef.current?.start();
    setFinalScore(null);
  }, []);

  const cycleCharacter = useCallback(() => {
    setSkin((current) => (current + 1) % 3);
    engineRef.current?.cycleSkin();
  }, []);

  const cycleBoard = useCallback(() => {
    setBoardStyle((current) => (current + 1) % 3);
    engineRef.current?.cycleBoard();
  }, []);

  const handleKeyDown = useCallback((event: KeyboardEvent) => {
    if (event.repeat) return;
    const target = event.target;
    if (target instanceof HTMLElement && (target.isContentEditable || ["INPUT", "TEXTAREA", "SELECT", "BUTTON"].includes(target.tagName))) return;
    switch (event.key.toLowerCase()) {
      case "arrowleft": case "a":
        event.preventDefault(); engineRef.current?.moveLane(-1); break;
      case "arrowright": case "d":
        event.preventDefault(); engineRef.current?.moveLane(1); break;
      case "arrowup": case "w":
        event.preventDefault(); engineRef.current?.jump(); break;
      case "arrowdown": case "s":
        event.preventDefault(); engineRef.current?.fastDrop(); break;
      case " ":
        event.preventDefault();
        if (hud.status !== "running") { start(); break; }
        if (performance.now() - lastSpaceRef.current < 320) engineRef.current?.activateHoverboard();
        else engineRef.current?.jump();
        lastSpaceRef.current = performance.now();
        break;
      case "escape": case "p":
        event.preventDefault(); togglePause(); break;
    }
  }, [hud.status, start, togglePause]);

  useEffect(() => {
    window.addEventListener("keydown", handleKeyDown, { passive: false });
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [handleKeyDown]);

  const onPointerDown = (event: PointerEvent<HTMLDivElement>) => {
    pointerRef.current = { x: event.clientX, y: event.clientY, at: performance.now() };
  };

  const onPointerUp = (event: PointerEvent<HTMLDivElement>) => {
    const startPoint = pointerRef.current;
    pointerRef.current = null;
    if (!startPoint || hud.status !== "running") return;
    const dx = event.clientX - startPoint.x;
    const dy = event.clientY - startPoint.y;
    if (Math.max(Math.abs(dx), Math.abs(dy)) < 24) return;
    if (Math.abs(dx) > Math.abs(dy)) engineRef.current?.moveLane(dx > 0 ? 1 : -1);
    else if (dy < 0) engineRef.current?.jump();
    else engineRef.current?.fastDrop();
  };

  const activePowerUps = (Object.entries(hud.powerUps) as [RunnerPowerUp, number][]).filter(([, time]) => time > 0);
  const isReady = hud.status === "ready";
  const isPaused = hud.status === "paused";
  const isCrashed = hud.status === "crashed";

  return (
    <main
      className="fixed inset-0 z-[100] h-[100dvh] w-screen overflow-hidden bg-[#171b20] text-white select-none"
      style={{ touchAction: "none" }}
      onPointerDown={onPointerDown}
      onPointerUp={onPointerUp}
      onContextMenu={(event) => event.preventDefault()}
    >
      <canvas ref={canvasRef} className="absolute inset-0 block h-full w-full" aria-label="Three-dimensional endless runner game" />

      <div className="pointer-events-none absolute inset-0 bg-[linear-gradient(180deg,rgba(18,25,35,.42)_0%,transparent_27%,transparent_62%,rgba(14,19,26,.35)_100%)]" />

      <header className="pointer-events-none absolute inset-x-0 top-0 z-10 flex items-start justify-between p-4 sm:p-7">
        <div className="rounded-2xl border border-white/15 bg-[#17212c]/50 px-4 py-3 shadow-xl backdrop-blur-xl">
          <div className="flex items-center gap-2 text-[10px] font-black tracking-[.28em] text-amber-200"><span className="h-2 w-2 rounded-full bg-amber-300 shadow-[0_0_12px_#ffc75e]" /> RUN DISTANCE</div>
          <div className="mt-1 text-2xl font-black tabular-nums tracking-wider sm:text-3xl">{hud.distance.toLocaleString("en-US")} <span className="text-xs font-bold text-white/55">m</span></div>
          <div className="mt-1 text-[10px] font-semibold tracking-[.16em] text-white/55">SPEED {hud.speed} KM/H</div>
        </div>

        <div className="flex items-start gap-2 sm:gap-3">
          <div className="rounded-2xl border border-white/15 bg-[#17212c]/55 px-4 py-3 text-right shadow-xl backdrop-blur-xl">
            <div className="text-[10px] font-black tracking-[.25em] text-white/55">SCORE</div>
            <div className="text-2xl font-black tabular-nums tracking-wider text-white sm:text-3xl">{formatScore(hud.score)}</div>
            <div className="mt-1 flex items-center justify-end gap-2">
              <span className="rounded-md bg-amber-400/15 px-2 py-0.5 text-[10px] font-black text-amber-200">x{hud.multiplier}</span>
              <span className="text-[11px] font-bold text-amber-100">◈ {hud.coins}</span>
            </div>
          </div>
          <button onClick={togglePause} aria-label={isPaused ? "Resume game" : "Pause game"} className="pointer-events-auto grid h-12 w-12 place-items-center rounded-xl border border-white/15 bg-[#17212c]/65 text-white shadow-xl backdrop-blur-xl transition hover:bg-white/15">
            {isPaused ? <Play size={19} /> : <Pause size={19} />}
          </button>
        </div>
      </header>

      <div className="pointer-events-none absolute bottom-5 left-4 z-10 flex flex-col gap-2 sm:bottom-7 sm:left-7">
        <div className="rounded-xl border border-white/10 bg-[#17212c]/55 px-3 py-2 backdrop-blur-lg">
          <div className="text-[9px] font-black tracking-[.22em] text-white/45">PERSONAL BEST</div>
          <div className="text-lg font-black tabular-nums">{formatScore(Math.max(highScore, hud.highScore))}</div>
        </div>
        {activePowerUps.map(([type, time]) => (
          <div key={type} className="flex items-center gap-2 rounded-xl border border-cyan-200/25 bg-cyan-950/55 px-3 py-2 text-cyan-100 shadow-lg backdrop-blur-xl">
            <PowerIcon type={type} />
            <span className="text-[9px] font-black tracking-wider">{POWER_LABELS[type]}</span>
            <span className="text-xs font-black tabular-nums">{time.toFixed(1)}s</span>
          </div>
        ))}
        {hud.hoverboard && <div className="flex items-center gap-2 rounded-xl border border-cyan-200/30 bg-cyan-950/65 px-3 py-2 text-[10px] font-black tracking-widest text-cyan-100"><Shield size={14} /> HOVERBOARD SHIELD</div>}
      </div>

      <div className="absolute bottom-5 right-4 z-10 flex flex-col items-end gap-2 sm:bottom-7 sm:right-7">
        <button onClick={() => engineRef.current?.activateHoverboard()} disabled={hud.status !== "running" || hud.hoverboard} className="pointer-events-auto flex items-center gap-2 rounded-xl border border-cyan-200/30 bg-cyan-950/70 px-4 py-3 text-[10px] font-black tracking-[.16em] text-cyan-100 shadow-xl backdrop-blur-xl transition hover:bg-cyan-800/80 disabled:opacity-40">
          <Shield size={15} /> HOVERBOARD <span className="text-cyan-300">SPACE x2</span>
        </button>
        <div className="pointer-events-none hidden items-center gap-2 rounded-xl border border-white/10 bg-[#17212c]/50 px-3 py-2 text-[9px] font-bold tracking-wider text-white/60 backdrop-blur-lg sm:flex">
          <ArrowLeft size={13} /> A / ← <ArrowRight size={13} /> D / →
          <ArrowUp size={13} /> JUMP <ArrowDown size={13} /> SLIDE
        </div>
      </div>

      {(isReady || isPaused || isCrashed) && (
        <div className="absolute inset-0 z-20 grid place-items-center bg-[#101720]/35 p-5 backdrop-blur-[3px]">
          <section className="w-full max-w-md rounded-[2rem] border border-white/20 bg-[linear-gradient(145deg,rgba(28,43,57,.94),rgba(12,20,30,.9))] p-6 text-center shadow-[0_28px_100px_rgba(0,0,0,.55)] sm:p-9">
            <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl border border-amber-200/30 bg-amber-300/10 text-amber-200 shadow-[0_0_40px_rgba(251,191,36,.15)]">
              {isCrashed ? <Zap size={26} /> : isPaused ? <Pause size={24} /> : <Sparkles size={26} />}
            </div>
            <div className="text-[10px] font-black tracking-[.38em] text-amber-200/80">METRO DASH // ENDLESS RUN</div>
            <h1 className="mt-3 text-4xl font-black tracking-tight sm:text-5xl">{isCrashed ? "RUN OVER" : isPaused ? "PAUSED" : "CITY SPRINT"}</h1>
            <p className="mx-auto mt-3 max-w-xs text-sm leading-6 text-white/65">
              {isCrashed ? "The inspector caught up. One more run — the tracks are waiting." : isPaused ? "Take a breath. Your run is paused." : "Dodge trains, ride the rails and collect every coin. How far can you run?"}
            </p>
            {(isCrashed || isPaused) && (
              <div className="mt-5 grid grid-cols-2 gap-3">
                <div className="rounded-xl border border-white/10 bg-white/5 p-3"><div className="text-[9px] font-black tracking-[.2em] text-white/45">RUN SCORE</div><div className="mt-1 text-xl font-black tabular-nums">{formatScore(finalScore ?? hud.score)}</div></div>
                <div className="rounded-xl border border-white/10 bg-white/5 p-3"><div className="text-[9px] font-black tracking-[.2em] text-white/45">COINS</div><div className="mt-1 text-xl font-black tabular-nums text-amber-200">{hud.coins}</div></div>
              </div>
            )}
            {!isReady && (
              <div className="mt-5 flex items-center justify-center gap-2 text-[10px] font-bold tracking-[.16em] text-amber-100/65">
                <span>BEST {formatScore(highScore)}</span><span className="text-white/25">•</span><span>{hud.distance} METRES</span>
              </div>
            )}
            {isReady && (
              <div className="mt-6 flex flex-wrap items-center justify-center gap-2">
                <button onClick={cycleCharacter} className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-4 py-2 text-[10px] font-black tracking-[.14em] text-white/80 transition hover:bg-white/10">
                  <span className="h-3 w-3 rounded-full" style={{ background: ["#ed6a3a", "#45a9d7", "#b36bd1"][skin] }} /> RUNNER {skin + 1}/3
                </button>
                <button onClick={cycleBoard} className="inline-flex items-center gap-2 rounded-full border border-cyan-200/20 bg-cyan-300/5 px-4 py-2 text-[10px] font-black tracking-[.14em] text-cyan-100/85 transition hover:bg-cyan-300/10">
                  <Shield size={13} /> BOARD {boardStyle + 1}/3
                </button>
              </div>
            )}
            <button onClick={isPaused ? togglePause : isCrashed ? restart : start} className="mt-6 flex w-full items-center justify-center gap-3 rounded-2xl bg-[linear-gradient(110deg,#ffb33d,#ff713b)] px-6 py-4 text-sm font-black tracking-[.2em] text-[#28180d] shadow-[0_12px_34px_rgba(255,139,53,.24)] transition hover:brightness-110 active:scale-[.98]">
              {isCrashed ? <RotateCcw size={17} /> : isPaused ? <Play size={17} /> : <Play size={17} />}
              {isCrashed ? "RUN AGAIN" : isPaused ? "RESUME RUN" : "TAP TO RUN"}
            </button>
            {isReady && <div className="mt-4 text-[9px] font-bold tracking-[.16em] text-white/40">SWIPE OR USE ARROW KEYS / WASD · SPACE TO JUMP</div>}
            {isCrashed && <div className="mt-4 text-[9px] font-bold tracking-[.16em] text-white/40">YOUR BEST: {formatScore(highScore)}</div>}
          </section>
        </div>
      )}

      <div className="pointer-events-none absolute left-1/2 top-1/2 z-10 hidden -translate-x-1/2 -translate-y-1/2 text-[9px] font-black tracking-[.24em] text-white/45 sm:block">
        {hud.status === "running" ? "RUN!" : ""}
      </div>
      <div className="pointer-events-none absolute inset-x-0 bottom-0 z-[5] h-1 bg-white/10">
        <div className="h-full bg-gradient-to-r from-amber-300 to-orange-500 transition-[width] duration-200" style={{ width: `${Math.min(100, hud.distance / 50)}%` }} />
      </div>
      <div className="sr-only" aria-live="polite">{hud.status} · score {hud.score} · coins {hud.coins}</div>
    </main>
  );
}
