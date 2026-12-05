"use client";

import { useCallback, useEffect, useRef, useState, type PointerEvent } from "react";
import {
  ArrowUp, Coins, Magnet, Pause, Play,
  RotateCcw, Shield, Sparkles, Volume2, VolumeX, Zap,
} from "lucide-react";
import { SubwayRunnerEngine, type RunnerHudState, type RunnerPowerUp } from "./engine";

const INITIAL_HUD: RunnerHudState = {
  status: "ready", score: 0, coins: 0, distance: 0, speed: 0, multiplier: 1,
  powerUps: {}, hoverboards: 3, hoverboardActive: false, highScore: 0,
};
const POWER_DURATION: Record<RunnerPowerUp, number> = { magnet: 10, jetpack: 7, sneakers: 10 };

function formatScore(value: number): string {
  return Math.max(0, value).toLocaleString("en-US").padStart(6, "0");
}
function PowerGlyph({ type }: { type: RunnerPowerUp }) {
  if (type === "magnet") return <Magnet size={16} />;
  if (type === "jetpack") return <Zap size={16} />;
  return <ArrowUp size={16} />;
}
function PowerRing({ type, remaining }: { type: RunnerPowerUp; remaining: number }) {
  const circumference = 2 * Math.PI * 19;
  const progress = Math.max(0, Math.min(1, remaining / POWER_DURATION[type]));
  const color = type === "magnet" ? "#5de4ff" : type === "jetpack" ? "#ffb94e" : "#74f0a0";
  return (
    <div className="relative grid h-12 w-12 place-items-center rounded-full border border-white/15 bg-slate-950/75 shadow-[inset_0_1px_5px_rgba(255,255,255,.08),0_5px_20px_rgba(0,0,0,.25)] backdrop-blur-md">
      <svg viewBox="0 0 44 44" className="absolute inset-0 h-full w-full -rotate-90">
        <circle cx="22" cy="22" r="19" fill="none" stroke="rgba(255,255,255,.16)" strokeWidth="2.5" />
        <circle cx="22" cy="22" r="19" fill="none" stroke={color} strokeWidth="2.5" strokeLinecap="round" strokeDasharray={circumference} strokeDashoffset={circumference * (1 - progress)} />
      </svg>
      <span style={{ color }}><PowerGlyph type={type} /></span>
      <span className="absolute -bottom-1 -right-1 rounded-full border border-white/15 bg-slate-950 px-1 text-[8px] font-black tabular-nums text-white">{remaining.toFixed(0)}</span>
    </div>
  );
}

export function SubwayRunnerGame() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const engineRef = useRef<SubwayRunnerEngine | null>(null);
  const pointerRef = useRef<{ x: number; y: number } | null>(null);
  const lastTapRef = useRef(0);
  const [hud, setHud] = useState<RunnerHudState>(INITIAL_HUD);
  const [highScore, setHighScore] = useState(0);
  const [totalCoins, setTotalCoins] = useState(0);
  const [finalScore, setFinalScore] = useState<number | null>(null);
  const [muted, setMuted] = useState(false);
  const [skin, setSkin] = useState(0);
  const [board, setBoard] = useState(0);

  useEffect(() => {
    try {
      const value = Number(window.localStorage.getItem("metro-dash-best") ?? 0);
      setHighScore(Number.isFinite(value) ? value : 0);
      const savedCoins = Number(window.localStorage.getItem("metro-dash-total-coins") ?? 0);
      setTotalCoins(Number.isFinite(savedCoins) ? savedCoins : 0);
    } catch { setHighScore(0); }
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    let engine: SubwayRunnerEngine;
    try {
      engine = new SubwayRunnerEngine(canvas, {
        onHud: setHud,
        onCrash: (value, coins) => {
          setFinalScore(value);
          setHighScore((previous) => {
            const next = Math.max(previous, value);
            try { window.localStorage.setItem("metro-dash-best", String(next)); } catch { /* Local storage is optional. */ }
            return next;
          });
          setTotalCoins((previous) => {
            const next = previous + coins;
            try { window.localStorage.setItem("metro-dash-total-coins", String(next)); } catch { /* Local storage is optional. */ }
            return next;
          });
        },
        onStart: () => setFinalScore(null),
      });
    } catch (error) {
      console.error("Unable to initialize Metro Dash:", error);
      return;
    }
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
  const togglePause = useCallback(() => engineRef.current?.pause(), []);
  const restart = useCallback(() => {
    engineRef.current?.restart();
    engineRef.current?.start();
    setFinalScore(null);
  }, []);
  const toggleMute = useCallback(() => {
    const next = engineRef.current?.toggleMute();
    if (next !== undefined) setMuted(next);
  }, []);

  const onKeyDown = useCallback((event: KeyboardEvent) => {
    if (event.repeat) return;
    const target = event.target;
    if (target instanceof HTMLElement && (target.isContentEditable || ["INPUT", "TEXTAREA", "SELECT", "BUTTON"].includes(target.tagName))) return;
    switch (event.key.toLowerCase()) {
      case "arrowleft": case "a": event.preventDefault(); engineRef.current?.moveLane(-1); break;
      case "arrowright": case "d": event.preventDefault(); engineRef.current?.moveLane(1); break;
      case "arrowup": case "w": case " ": event.preventDefault(); if (hud.status === "crashed") restart(); else if (hud.status !== "running") start(); else engineRef.current?.jump(); break;
      case "arrowdown": case "s": event.preventDefault(); engineRef.current?.fastDrop(); break;
      case "escape": case "p": event.preventDefault(); togglePause(); break;
    }
  }, [hud.status, restart, start, togglePause]);

  useEffect(() => {
    window.addEventListener("keydown", onKeyDown, { passive: false });
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onKeyDown]);

  const onPointerDown = (event: PointerEvent<HTMLElement>) => {
    pointerRef.current = { x: event.clientX, y: event.clientY };
    const now = performance.now();
    if (hud.status === "running" && now - lastTapRef.current < 300) engineRef.current?.activateHoverboard();
    lastTapRef.current = now;
  };
  const onPointerUp = (event: PointerEvent<HTMLElement>) => {
    const origin = pointerRef.current;
    pointerRef.current = null;
    if (!origin || hud.status !== "running") return;
    const dx = event.clientX - origin.x;
    const dy = event.clientY - origin.y;
    if (Math.max(Math.abs(dx), Math.abs(dy)) < 26) return;
    if (Math.abs(dx) > Math.abs(dy)) engineRef.current?.moveLane(dx > 0 ? 1 : -1);
    else if (dy < 0) engineRef.current?.jump();
    else engineRef.current?.fastDrop();
  };

  const ready = hud.status === "ready";
  const paused = hud.status === "paused";
  const crashed = hud.status === "crashed";
  const activePowers = (Object.entries(hud.powerUps) as [RunnerPowerUp, number][]).filter(([, time]) => time > 0);

  return (
    <main
      className="fixed inset-0 z-[100] h-[100dvh] w-screen overflow-hidden bg-[#111a25] font-sans text-white select-none"
      style={{ touchAction: "none" }}
      onPointerDown={onPointerDown}
      onPointerUp={onPointerUp}
      onContextMenu={(event) => event.preventDefault()}
    >
      <canvas ref={canvasRef} className="absolute inset-0 block h-full w-full" aria-label="Metro Dash three-dimensional endless runner" />
      <div className="pointer-events-none absolute inset-0 bg-[linear-gradient(180deg,rgba(7,13,22,.42),transparent_26%,transparent_68%,rgba(7,13,22,.4))]" />

      <div className="pointer-events-none absolute left-4 top-4 z-10 flex gap-2 sm:left-7 sm:top-7">
        <button onClick={togglePause} aria-label={paused ? "Resume" : "Pause"} className="pointer-events-auto grid h-11 w-11 place-items-center rounded-full border border-white/15 bg-slate-950/75 shadow-[inset_0_1px_5px_rgba(255,255,255,.08),0_6px_22px_rgba(0,0,0,.25)] backdrop-blur-md transition hover:border-cyan-200/40">
          {paused ? <Play size={17} /> : <Pause size={17} />}
        </button>
        <button onClick={toggleMute} aria-label={muted ? "Unmute audio" : "Mute audio"} className="pointer-events-auto grid h-11 w-11 place-items-center rounded-full border border-white/15 bg-slate-950/75 text-white/85 shadow-lg backdrop-blur-md transition hover:border-cyan-200/40">
          {muted ? <VolumeX size={17} /> : <Volume2 size={17} />}
        </button>
      </div>

      <div className="pointer-events-none absolute right-4 top-4 z-10 flex flex-col items-end gap-2 sm:right-7 sm:top-7">
        <div className="-skew-x-12 rounded-xl border border-white/15 bg-slate-950/75 px-4 py-2 text-right shadow-[inset_0_1px_8px_rgba(255,255,255,.06),0_8px_24px_rgba(0,0,0,.3)] backdrop-blur-md">
          <div className="skew-x-12 text-[9px] font-black tracking-[.28em] text-white/50">SCORE</div>
          <div className="skew-x-12 font-mono text-2xl font-black tabular-nums tracking-wider text-white sm:text-3xl">{formatScore(hud.score)}</div>
        </div>
        <div className="flex items-center gap-2">
          <div className="rounded-md border border-amber-200/35 bg-amber-400/15 px-3 py-1 text-[11px] font-black tracking-widest text-amber-200 shadow-[0_0_20px_rgba(255,190,70,.18)]">{hud.multiplier}X</div>
          <div className="-skew-x-12 flex items-center gap-2 rounded-lg border border-amber-200/25 bg-slate-950/75 px-3 py-2 text-sm font-black text-amber-100 shadow-lg backdrop-blur-md">
            <span className="skew-x-12 inline-flex items-center gap-1"><Coins size={15} className="animate-[spin_3s_linear_infinite]" /> {hud.coins}</span>
          </div>
        </div>
        <div className="text-[9px] font-black tracking-[.2em] text-white/55">DISTANCE {hud.distance} M · {hud.speed} KM/H</div>
      </div>

      <div className="pointer-events-none absolute bottom-5 left-4 z-10 flex items-end gap-2 sm:bottom-7 sm:left-7">
        {activePowers.map(([type, remaining]) => <PowerRing key={type} type={type} remaining={remaining} />)}
      </div>

      <div className="absolute bottom-5 right-4 z-10 sm:bottom-7 sm:right-7">
        <button onClick={() => engineRef.current?.activateHoverboard()} disabled={hud.status !== "running" || hud.hoverboardActive || hud.hoverboards <= 0} className="pointer-events-auto relative grid h-[62px] w-[62px] place-items-center rounded-full border border-cyan-200/45 bg-slate-950/80 text-cyan-100 shadow-[0_0_28px_rgba(36,207,236,.2),inset_0_1px_8px_rgba(255,255,255,.08)] backdrop-blur-md transition hover:scale-105 active:scale-95 disabled:opacity-40" aria-label="Activate hoverboard shield">
          <Shield size={25} />
          <span className="absolute -right-1 -top-1 rounded-full border border-cyan-100/40 bg-cyan-500 px-1.5 py-0.5 text-[9px] font-black text-slate-950">x{hud.hoverboards}</span>
          <span className="absolute -bottom-4 whitespace-nowrap text-[8px] font-black tracking-widest text-cyan-100/70">DOUBLE TAP / SPACE</span>
        </button>
      </div>

      {(ready || paused || crashed) && (
        <div className="absolute inset-0 z-20 grid place-items-center bg-[#0b1420]/30 p-4 backdrop-blur-[2px]">
          <section className="relative w-full max-w-[420px] overflow-hidden rounded-[28px] border border-white/15 bg-[linear-gradient(145deg,rgba(18,35,50,.92),rgba(8,17,28,.94))] p-6 text-center shadow-[0_28px_100px_rgba(0,0,0,.58)] sm:p-8">
            <div className="pointer-events-none absolute -right-16 -top-20 h-48 w-48 rounded-full bg-amber-400/10 blur-3xl" />
            <div className="relative">
              <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-2xl border border-amber-200/30 bg-amber-300/10 text-amber-200 shadow-[0_0_32px_rgba(255,190,70,.16)]">
                {crashed ? <Zap size={23} /> : paused ? <Pause size={22} /> : <Sparkles size={23} />}
              </div>
              {ready ? (
                <>
                  <div className="text-[9px] font-black tracking-[.42em] text-amber-200/75">ARCADE RAIL RUNNER</div>
                  <h1 className="mt-2 text-4xl font-black italic tracking-tight sm:text-5xl">METRO <span className="text-amber-300">DASH</span></h1>
                  <p className="mx-auto mt-2 max-w-xs text-xs leading-5 text-white/60">Race the sunset line. Dodge the express. Own the tracks.</p>
                  <div className="mx-auto mt-4 inline-flex -skew-x-12 items-center gap-4 rounded-lg border border-white/10 bg-black/25 px-4 py-2 text-left">
                    <div className="skew-x-12"><div className="text-[8px] font-black tracking-widest text-white/45">BEST SCORE</div><div className="text-lg font-black tabular-nums">{formatScore(highScore)}</div></div>
                    <div className="h-7 w-px bg-white/15" />
                    <div className="skew-x-12"><div className="text-[8px] font-black tracking-widest text-white/45">TOTAL COINS</div><div className="text-lg font-black tabular-nums text-amber-200">{totalCoins}</div></div>
                  </div>
                  <div className="mt-5 flex items-center justify-center gap-2">
                    <button onClick={() => { setSkin((value) => (value + 1) % 3); engineRef.current?.cycleSkin(); }} className="rounded-full border border-white/15 bg-white/5 px-3 py-2 text-[9px] font-black tracking-widest text-white/80">RUNNER {skin + 1}/3</button>
                    <button onClick={() => { setBoard((value) => (value + 1) % 3); engineRef.current?.cycleBoard(); }} className="rounded-full border border-cyan-200/20 bg-cyan-300/5 px-3 py-2 text-[9px] font-black tracking-widest text-cyan-100">BOARD {board + 1}/3</button>
                  </div>
                </>
              ) : (
                <>
                  <div className="text-[9px] font-black tracking-[.4em] text-amber-200/75">{crashed ? "END OF THE LINE" : "TAKE A BREATHER"}</div>
                  <h2 className="mt-2 text-3xl font-black italic">{crashed ? "RUN OVER" : "PAUSED"}</h2>
                  <div className="mt-5 grid grid-cols-2 gap-3">
                    <div className="rounded-xl border border-white/10 bg-white/[.045] p-3"><div className="text-[8px] font-black tracking-widest text-white/45">FINAL SCORE</div><div className="mt-1 text-xl font-black tabular-nums">{formatScore(finalScore ?? hud.score)}</div></div>
                    <div className="rounded-xl border border-white/10 bg-white/[.045] p-3"><div className="text-[8px] font-black tracking-widest text-white/45">COINS</div><div className="mt-1 text-xl font-black tabular-nums text-amber-200">{hud.coins}</div></div>
                  </div>
                  {crashed && finalScore !== null && finalScore > highScore && <div className="mt-3 inline-flex -skew-x-12 bg-amber-300 px-3 py-1 text-[9px] font-black tracking-widest text-slate-950"><span className="skew-x-12">NEW HIGH SCORE</span></div>}
                  <div className="mt-3 text-[9px] font-bold tracking-widest text-white/45">PERSONAL BEST {formatScore(highScore)}</div>
                </>
              )}
              <button onClick={paused ? togglePause : crashed ? restart : start} className="mt-6 flex w-full -skew-x-6 items-center justify-center gap-3 rounded-xl bg-[linear-gradient(110deg,#ffd36b,#ff8b45)] px-6 py-4 text-sm font-black tracking-[.24em] text-[#29170b] shadow-[0_10px_32px_rgba(255,153,64,.28)] transition hover:brightness-110 active:scale-[.98]">
                <span className="skew-x-6 inline-flex items-center gap-2">{crashed ? <RotateCcw size={17} /> : <Play size={17} />}{crashed ? "RUN AGAIN" : paused ? "RESUME RUN" : "PLAY"}</span>
              </button>
              {ready && <div className="mt-4 flex items-center justify-center gap-3 text-[8px] font-bold tracking-widest text-white/40"><span>SWIPE / WASD</span><span>·</span><span>SPACE JUMP</span><span>·</span><span>DOWN SLIDE</span></div>}
            </div>
          </section>
        </div>
      )}
      <div className="pointer-events-none absolute bottom-0 left-0 right-0 h-px bg-white/10" />
      <div className="sr-only" aria-live="polite">{hud.status}, score {hud.score}, coins {hud.coins}</div>
    </main>
  );
}
