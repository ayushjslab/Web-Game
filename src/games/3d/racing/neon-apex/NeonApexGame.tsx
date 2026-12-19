"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { TouchEvent } from "react";
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, Gauge, Pause, Play, RotateCcw, Trophy, Zap } from "lucide-react";

type Phase = "ready" | "running" | "paused" | "crashed";
type Traffic = { lane: number; z: number; color: string; passed: boolean };
type Pickup = { lane: number; z: number; collected: boolean };
type Engine = {
  phase: Phase; lane: number; speed: number; distance: number; coins: number;
  nitro: number; traffic: Traffic[]; pickups: Pickup[]; offset: number;
  spawn: number; pickupSpawn: number; last: number; hud: number; keys: Set<string>;
  touchX: number | null; best: number;
};

const colors = ["#ff5577", "#f6b83f", "#8b7cff", "#38bdf8", "#e8edf7"];
const lanes = [-1, 0, 1];

function rounded(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  ctx.fill();
}

function paintCar(ctx: CanvasRenderingContext2D, x: number, y: number, scale: number, color: string, player = false) {
  const w = (player ? 48 : 39) * scale;
  const h = (player ? 82 : 68) * scale;
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = "rgba(0,0,0,.4)";
  ctx.beginPath(); ctx.ellipse(0, h * .35, w * .72, h * .18, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#080d17"; rounded(ctx, -w * .58, -h * .18, w * 1.16, h * .76, 7 * scale);
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(-w * .48, h * .25); ctx.lineTo(-w * .42, -h * .28);
  ctx.quadraticCurveTo(-w * .35, -h * .5, -w * .18, -h * .51);
  ctx.lineTo(w * .18, -h * .51); ctx.quadraticCurveTo(w * .35, -h * .5, w * .42, -h * .28);
  ctx.lineTo(w * .48, h * .25); ctx.quadraticCurveTo(0, h * .39, -w * .48, h * .25); ctx.closePath(); ctx.fill();
  ctx.fillStyle = "#17243a";
  ctx.beginPath(); ctx.moveTo(-w * .31, -h * .25); ctx.lineTo(-w * .2, -h * .43);
  ctx.lineTo(w * .2, -h * .43); ctx.lineTo(w * .31, -h * .25); ctx.closePath(); ctx.fill();
  ctx.fillStyle = "#dffaff";
  rounded(ctx, -w * .35, h * .18, w * .19, h * .07, 2 * scale);
  rounded(ctx, w * .16, h * .18, w * .19, h * .07, 2 * scale);
  ctx.fillStyle = "#ff425e";
  rounded(ctx, -w * .38, h * .27, w * .2, h * .07, 2 * scale);
  rounded(ctx, w * .18, h * .27, w * .2, h * .07, 2 * scale);
  ctx.restore();
}

export function NeonApexGame() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const engine = useRef<Engine>({
    phase: "ready", lane: 0, speed: 0, distance: 0, coins: 0, nitro: 100,
    traffic: [], pickups: [], offset: 0, spawn: .5, pickupSpawn: 1.5,
    last: 0, hud: 0, keys: new Set(), touchX: null, best: 0,
  });
  const [phase, setPhase] = useState<Phase>("ready");
  const [speed, setSpeed] = useState(0);
  const [distance, setDistance] = useState(0);
  const [coins, setCoins] = useState(0);
  const [nitro, setNitro] = useState(100);
  const [best, setBest] = useState(0);

  const start = useCallback(() => {
    const g = engine.current;
    Object.assign(g, { phase: "running", lane: 0, speed: 110, distance: 0, coins: 0, nitro: 100, traffic: [], pickups: [], offset: 0, spawn: .5, pickupSpawn: 1.5, last: 0, hud: 0 });
    setPhase("running"); setSpeed(110); setDistance(0); setCoins(0); setNitro(100);
  }, []);

  const steer = useCallback((direction: number) => {
    const g = engine.current;
    if (g.phase === "running") g.lane = Math.max(-1, Math.min(1, g.lane + direction));
  }, []);

  const pause = useCallback(() => {
    const g = engine.current;
    if (g.phase === "running") { g.phase = "paused"; setPhase("paused"); }
    else if (g.phase === "paused") { g.phase = "running"; g.last = 0; setPhase("running"); }
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d", { alpha: false });
    if (!ctx) return;
    const g = engine.current;
    let width = 1, height = 1, dpr = 1, raf = 0;

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      width = Math.max(1, rect.width); height = Math.max(1, rect.height);
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(width * dpr); canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    const observer = new ResizeObserver(resize);
    observer.observe(canvas);

    const keyDown = (event: KeyboardEvent) => {
      const key = event.key.toLowerCase();
      if (["arrowleft", "arrowright", "arrowup", "arrowdown", " "].includes(key)) event.preventDefault();
      if (g.keys.has(key)) return;
      g.keys.add(key);
      if (key === "arrowleft" || key === "a") g.lane = Math.max(-1, g.lane - 1);
      if (key === "arrowright" || key === "d") g.lane = Math.min(1, g.lane + 1);
      if (key === "escape" || key === "p") {
        if (g.phase === "running") { g.phase = "paused"; setPhase("paused"); }
        else if (g.phase === "paused") { g.phase = "running"; g.last = 0; setPhase("running"); }
      }
    };
    const keyUp = (event: KeyboardEvent) => { g.keys.delete(event.key.toLowerCase()); };
    window.addEventListener("keydown", keyDown);
    window.addEventListener("keyup", keyUp);

    const project = (z: number) => {
      const t = Math.max(0, Math.min(1, z));
      return { x: width / 2, y: height * .36 + Math.pow(t, 1.72) * height * .72, half: width * (.09 + t * .43), scale: .18 + t * 1.22 };
    };

    const render = (now: number) => {
      const dt = g.last ? Math.min((now - g.last) / 1000, .04) : 0;
      g.last = now;

      if (g.phase === "running") {
        const braking = g.keys.has("arrowdown") || g.keys.has("s");
        const accelerating = g.keys.has("arrowup") || g.keys.has("w");
        const boosting = (g.keys.has(" ") || g.keys.has("shift")) && g.nitro > 0;
        const target = braking ? 115 : boosting ? 310 : accelerating ? 255 : 205;
        g.speed += (target - g.speed) * Math.min(1, dt * 1.8);
        g.nitro = boosting ? Math.max(0, g.nitro - dt * 28) : Math.min(100, g.nitro + dt * 8);
        const pace = g.speed / 205;
        g.distance += g.speed * dt / 18;
        g.offset = (g.offset + dt * pace * .85) % 1;
        g.spawn -= dt;
        if (g.spawn <= 0) {
          g.traffic.push({ lane: lanes[Math.floor(Math.random() * 3)], z: .02, color: colors[Math.floor(Math.random() * colors.length)], passed: false });
          g.spawn = Math.max(.48, 1.12 - g.distance / 450) + Math.random() * .42;
        }
        g.pickupSpawn -= dt;
        if (g.pickupSpawn <= 0) {
          const lane = lanes[Math.floor(Math.random() * 3)];
          for (let i = 0; i < 4; i++) g.pickups.push({ lane, z: -i * .045, collected: false });
          g.pickupSpawn = 2.2 + Math.random() * 1.8;
        }
        for (const car of g.traffic) {
          car.z += dt * (.23 + pace * .24);
          if (!car.passed && car.z > .79) {
            car.passed = true;
            if (car.lane === g.lane) {
              g.phase = "crashed"; setPhase("crashed");
              g.best = Math.max(g.best, Math.floor(g.distance));
              try { localStorage.setItem("neon-apex-best", String(g.best)); } catch { /* Storage may be disabled. */ }
              setBest(g.best);
            }
          }
        }
        for (const coin of g.pickups) {
          coin.z += dt * (.23 + pace * .24);
          if (!coin.collected && coin.lane === g.lane && coin.z > .76 && coin.z < .88) { coin.collected = true; g.coins += 1; }
        }
        g.traffic = g.traffic.filter((car) => car.z < 1.12);
        g.pickups = g.pickups.filter((coin) => coin.z < 1.08 && !coin.collected);
        g.hud += dt;
        if (g.hud > .1) {
          g.hud = 0; setSpeed(Math.round(g.speed)); setDistance(Math.floor(g.distance)); setCoins(g.coins); setNitro(Math.round(g.nitro));
        }
      }

      const sky = ctx.createLinearGradient(0, 0, 0, height);
      sky.addColorStop(0, "#080d1c"); sky.addColorStop(.5, "#172447"); sky.addColorStop(1, "#10151e");
      ctx.fillStyle = sky; ctx.fillRect(0, 0, width, height);
      const horizon = height * .36;
      const glow = ctx.createRadialGradient(width / 2, horizon, 2, width / 2, horizon, width * .48);
      glow.addColorStop(0, "rgba(27,205,255,.2)"); glow.addColorStop(1, "rgba(27,205,255,0)");
      ctx.fillStyle = glow; ctx.fillRect(0, 0, width, height * .72);

      for (let i = 0; i < 22; i++) {
        const x = i / 21 * width, bw = width * (.018 + (i % 4) * .009);
        const bh = height * (.08 + ((i * 17) % 9) * .018);
        ctx.fillStyle = i % 3 === 0 ? "#111b32" : "#0c1427";
        ctx.fillRect(x, horizon - bh, bw, bh + 3);
        ctx.fillStyle = i % 2 ? "rgba(50,211,255,.42)" : "rgba(255,75,165,.35)";
        for (let wy = horizon - bh + 9; wy < horizon - 5; wy += 13) ctx.fillRect(x + 5, wy, 3, 4);
      }

      const top = project(0), bottom = project(1);
      ctx.fillStyle = "#202734";
      ctx.beginPath(); ctx.moveTo(top.x - top.half, top.y); ctx.lineTo(top.x + top.half, top.y); ctx.lineTo(bottom.x + bottom.half, bottom.y); ctx.lineTo(bottom.x - bottom.half, bottom.y); ctx.closePath(); ctx.fill();
      ctx.fillStyle = "#111722";
      ctx.beginPath(); ctx.moveTo(top.x - top.half * .08, top.y); ctx.lineTo(top.x + top.half * .08, top.y); ctx.lineTo(bottom.x + bottom.half * .08, bottom.y); ctx.lineTo(bottom.x - bottom.half * .08, bottom.y); ctx.closePath(); ctx.fill();

      ctx.strokeStyle = "rgba(49,211,255,.8)"; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(top.x - top.half, top.y); ctx.lineTo(bottom.x - bottom.half, bottom.y); ctx.moveTo(top.x + top.half, top.y); ctx.lineTo(bottom.x + bottom.half, bottom.y); ctx.stroke();
      for (let i = 0; i < 14; i++) {
        const p = project((i / 14 + g.offset) % 1);
        ctx.fillStyle = "rgba(220,235,255,.62)";
        for (const divider of [-1 / 3, 1 / 3]) ctx.fillRect(p.x + p.half * divider - 1.2 * p.scale, p.y, 2.4 * p.scale, height * .035 * p.scale);
      }
      for (let i = 0; i < 12; i++) {
        const p = project((i / 12 + g.offset * .8) % 1), side = p.half + 14 * p.scale;
        ctx.fillStyle = "#27d8ff"; ctx.globalAlpha = .25 + ((i / 12 + g.offset * .8) % 1) * .7;
        ctx.fillRect(p.x - side, p.y - 20 * p.scale, 3 * p.scale, 24 * p.scale);
        ctx.fillRect(p.x + side, p.y - 20 * p.scale, 3 * p.scale, 24 * p.scale);
        ctx.globalAlpha = 1;
      }

      const objects = [
        ...g.traffic.map((item) => ({ z: item.z, kind: "car" as const, item })),
        ...g.pickups.filter((item) => !item.collected).map((item) => ({ z: item.z, kind: "coin" as const, item })),
      ].sort((a, b) => a.z - b.z);
      for (const object of objects) {
        const p = project(object.z), x = p.x + object.item.lane * p.half * .34;
        if (object.kind === "car") paintCar(ctx, x, p.y, p.scale * .86, object.item.color);
        else {
          ctx.save(); ctx.shadowColor = "#ffd166"; ctx.shadowBlur = 16 * p.scale;
          ctx.fillStyle = "#ffd166"; ctx.beginPath(); ctx.arc(x, p.y, 7 * p.scale, 0, Math.PI * 2); ctx.fill();
          ctx.strokeStyle = "#fff3bd"; ctx.lineWidth = 2 * p.scale; ctx.stroke(); ctx.restore();
        }
      }

      const playerX = width / 2 + g.lane * width * .145;
      if ((g.keys.has(" ") || g.keys.has("shift")) && g.nitro > 0 && g.phase === "running") {
        ctx.fillStyle = "rgba(36,210,255,.18)"; ctx.beginPath();
        ctx.moveTo(playerX - 14, height * .92); ctx.lineTo(playerX - 7, height * .75);
        ctx.lineTo(playerX + 7, height * .75); ctx.lineTo(playerX + 14, height * .92); ctx.fill();
      }
      paintCar(ctx, playerX, height * .84, 1.55, "#29d9ff", true);
      const vignette = ctx.createRadialGradient(width / 2, height / 2, height * .2, width / 2, height / 2, width * .72);
      vignette.addColorStop(0, "rgba(0,0,0,0)"); vignette.addColorStop(1, "rgba(0,0,0,.52)");
      ctx.fillStyle = vignette; ctx.fillRect(0, 0, width, height);
      ctx.fillStyle = "rgba(0,0,0,.45)"; rounded(ctx, width - 116, 18, 96, 32, 10);
      ctx.fillStyle = "#fff"; ctx.font = "700 12px system-ui"; ctx.textAlign = "center"; ctx.fillText("NEON APEX", width - 68, 39);
      raf = requestAnimationFrame(render);
    };

    try { g.best = Number(localStorage.getItem("neon-apex-best") || 0); setBest(g.best); } catch { g.best = 0; }
    raf = requestAnimationFrame(render);
    return () => {
      cancelAnimationFrame(raf); observer.disconnect();
      window.removeEventListener("keydown", keyDown); window.removeEventListener("keyup", keyUp);
    };
  }, []);

  const touchStart = (event: TouchEvent<HTMLCanvasElement>) => { engine.current.touchX = event.touches[0]?.clientX ?? null; };
  const touchEnd = (event: TouchEvent<HTMLCanvasElement>) => {
    const startX = engine.current.touchX, endX = event.changedTouches[0]?.clientX;
    if (startX !== null && endX !== undefined && Math.abs(endX - startX) > 24) steer(endX > startX ? 1 : -1);
    engine.current.touchX = null;
  };

  return (
    <main className="min-h-screen overflow-hidden bg-[#070a12] text-white">
      <div className="mx-auto flex min-h-screen w-full max-w-[1600px] flex-col px-3 py-4 sm:px-6 sm:py-6">
        <header className="mb-4 flex items-center justify-between gap-4">
          <a href="/games" className="flex items-center gap-2 text-xs font-bold uppercase tracking-[.22em] text-slate-400 hover:text-white">
            <span className="grid size-8 place-items-center rounded-xl border border-cyan-300/25 bg-cyan-300/10 text-cyan-300">N</span> Arcade / Racing
          </a>
          <span className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-[.2em] text-slate-500 sm:text-xs"><span className="size-2 rounded-full bg-emerald-400 shadow-[0_0_12px_#34d399]" /> Live engine</span>
        </header>

        <section className="grid flex-1 gap-4 lg:grid-cols-[minmax(0,1fr)_280px]">
          <div className="relative flex min-h-[570px] flex-col overflow-hidden rounded-[28px] border border-white/10 bg-[#0b1222] shadow-[0_30px_100px_rgba(0,0,0,.45)] sm:min-h-[650px]">
            <div className="absolute inset-x-0 top-0 z-10 flex items-start justify-between p-4 sm:p-6">
              <div><p className="text-[10px] font-bold uppercase tracking-[.28em] text-cyan-300">Midnight circuit · Season 01</p><h1 className="mt-1 text-2xl font-black tracking-tight sm:text-4xl">NEON <span className="text-cyan-300">APEX</span></h1></div>
              {phase === "running" && <button onClick={pause} aria-label="Pause game" className="grid size-10 place-items-center rounded-xl border border-white/15 bg-black/35 text-white backdrop-blur hover:bg-white/10"><Pause size={17} /></button>}
            </div>
            <canvas ref={canvasRef} onTouchStart={touchStart} onTouchEnd={touchEnd} aria-label="Neon Apex racing game. Swipe left or right to steer." className="absolute inset-0 h-full w-full touch-pan-y" />
            <div className="pointer-events-none absolute inset-x-0 bottom-0 z-10 flex items-end justify-between p-4 sm:p-6">
              <div className="rounded-2xl border border-white/10 bg-[#080d18]/75 px-4 py-3 backdrop-blur-md"><div className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-[.2em] text-slate-400"><Gauge size={13} className="text-cyan-300" /> Speed</div><div className="mt-1 flex items-baseline gap-1"><span className="text-3xl font-black tabular-nums sm:text-4xl">{speed}</span><span className="text-[10px] font-bold text-slate-500">KM/H</span></div></div>
              <div className="rounded-2xl border border-white/10 bg-[#080d18]/75 px-4 py-3 text-right backdrop-blur-md"><div className="text-[10px] font-bold uppercase tracking-[.2em] text-slate-400">Distance</div><div className="mt-1 text-3xl font-black tabular-nums sm:text-4xl">{distance.toLocaleString()}<span className="ml-1 text-xs text-slate-500">m</span></div></div>
            </div>

            {phase !== "running" && <div className="absolute inset-0 z-20 grid place-items-center bg-[#050914]/55 p-5 backdrop-blur-[3px]">
              <div className="w-full max-w-md rounded-[28px] border border-white/15 bg-[#0b1222]/90 p-6 text-center shadow-2xl sm:p-9">
                <div className="mx-auto mb-5 grid size-16 place-items-center rounded-2xl border border-cyan-300/25 bg-cyan-300/10 text-cyan-300">{phase === "crashed" ? <Zap size={28} /> : phase === "paused" ? <Pause size={28} /> : <Play size={28} />}</div>
                <p className="text-[10px] font-bold uppercase tracking-[.3em] text-cyan-300">{phase === "crashed" ? "Race ended" : phase === "paused" ? "Take a breather" : "Ready to race?"}</p>
                <h2 className="mt-2 text-3xl font-black tracking-tight sm:text-4xl">{phase === "crashed" ? "WIPEOUT." : phase === "paused" ? "PAUSED" : "OWN THE NIGHT."}</h2>
                <p className="mx-auto mt-3 max-w-xs text-sm leading-6 text-slate-400">{phase === "crashed" ? "You hit traffic. Reset your line, hit the nitro and chase a new record." : phase === "paused" ? "Your race is frozen. Jump back in whenever you're ready." : "Thread through traffic, collect credits and push your speed into the red."}</p>
                {phase === "crashed" && <div className="mt-5 flex justify-center gap-8"><div><p className="text-2xl font-black">{distance}m</p><p className="text-[9px] font-bold uppercase tracking-widest text-slate-500">Distance</p></div><div><p className="text-2xl font-black text-amber-300">{coins}</p><p className="text-[9px] font-bold uppercase tracking-widest text-slate-500">Credits</p></div></div>}
                <button onClick={phase === "paused" ? pause : start} className="mt-7 flex h-13 w-full items-center justify-center gap-2 rounded-2xl bg-cyan-300 px-5 text-sm font-black uppercase tracking-widest text-[#06101a] shadow-[0_8px_30px_rgba(34,211,238,.22)] transition hover:bg-cyan-200 active:scale-[.98]">{phase === "paused" ? <Play size={16} /> : phase === "crashed" ? <RotateCcw size={16} /> : <Play size={16} />}{phase === "paused" ? "Resume race" : phase === "crashed" ? "Race again" : "Start engine"}</button>
                <p className="mt-4 text-[9px] font-semibold uppercase tracking-[.18em] text-slate-500">WASD / Arrows to steer · Space for nitro</p>
              </div>
            </div>}
          </div>

          <aside className="flex flex-col gap-4">
            <div className="rounded-[24px] border border-white/10 bg-[#0d1423] p-5">
              <div className="flex items-center justify-between"><p className="text-[10px] font-bold uppercase tracking-[.22em] text-slate-400">Race telemetry</p><Gauge size={16} className="text-cyan-300" /></div>
              <div className="mt-5 grid grid-cols-2 gap-3">
                <div className="rounded-2xl bg-white/[.04] p-3"><p className="text-[9px] font-bold uppercase tracking-widest text-slate-500">Credits</p><p className="mt-1 text-2xl font-black text-amber-300 tabular-nums">{coins}</p></div>
                <div className="rounded-2xl bg-white/[.04] p-3"><p className="text-[9px] font-bold uppercase tracking-widest text-slate-500">Personal best</p><p className="mt-1 text-2xl font-black tabular-nums">{best}<span className="ml-1 text-[10px] text-slate-500">m</span></p></div>
              </div>
              <div className="mt-5"><div className="mb-2 flex items-center justify-between"><span className="flex items-center gap-2 text-xs font-bold text-slate-300"><Zap size={14} className="text-cyan-300" /> Nitro reserve</span><span className="text-xs font-black tabular-nums text-cyan-300">{nitro}%</span></div><div className="h-2 overflow-hidden rounded-full bg-white/10"><div className="h-full rounded-full bg-gradient-to-r from-cyan-400 to-blue-500 transition-[width] duration-150" style={{ width: String(nitro) + "%" }} /></div><p className="mt-2 text-[10px] leading-5 text-slate-500">Hold SPACE or SHIFT to burn nitro. Release to recharge.</p></div>
            </div>
            <div className="rounded-[24px] border border-white/10 bg-[#0d1423] p-5">
              <p className="text-[10px] font-bold uppercase tracking-[.22em] text-slate-400">Driver controls</p>
              <div className="mt-4 grid grid-cols-3 gap-2">
                <span /><button onPointerDown={() => engine.current.keys.add("arrowup")} onPointerUp={() => engine.current.keys.delete("arrowup")} onPointerLeave={() => engine.current.keys.delete("arrowup")} className="grid h-12 place-items-center rounded-xl border border-white/10 bg-white/[.05] text-slate-200 active:bg-cyan-300 active:text-black"><ArrowUp size={18} /></button><span />
                <button onClick={() => steer(-1)} className="grid h-12 place-items-center rounded-xl border border-white/10 bg-white/[.05] text-slate-200 active:bg-cyan-300 active:text-black"><ArrowLeft size={18} /></button>
                <button onClick={pause} className="grid h-12 place-items-center rounded-xl border border-white/10 bg-white/[.05] text-slate-200 active:bg-cyan-300 active:text-black"><Pause size={16} /></button>
                <button onClick={() => steer(1)} className="grid h-12 place-items-center rounded-xl border border-white/10 bg-white/[.05] text-slate-200 active:bg-cyan-300 active:text-black"><ArrowRight size={18} /></button>
                <button onPointerDown={() => engine.current.keys.add("arrowdown")} onPointerUp={() => engine.current.keys.delete("arrowdown")} onPointerLeave={() => engine.current.keys.delete("arrowdown")} className="grid h-12 place-items-center rounded-xl border border-white/10 bg-white/[.05] text-slate-200 active:bg-cyan-300 active:text-black"><ArrowDown size={18} /></button><button onPointerDown={() => engine.current.keys.add(" ")} onPointerUp={() => engine.current.keys.delete(" ")} onPointerLeave={() => engine.current.keys.delete(" ")} className="grid h-12 place-items-center rounded-xl border border-cyan-300/20 bg-cyan-300/10 text-cyan-300 active:bg-cyan-300 active:text-black"><Zap size={18} /></button><span />
              </div>
              <p className="mt-3 text-center text-[9px] font-semibold uppercase tracking-widest text-slate-600">Swipe on track · Tap arrows on mobile</p>
            </div>
            <div className="rounded-[24px] border border-white/10 bg-gradient-to-br from-[#17243b] to-[#0d1423] p-5"><div className="flex items-center gap-2 text-amber-300"><Trophy size={16} /><p className="text-[10px] font-bold uppercase tracking-[.22em]">Racing tip</p></div><p className="mt-3 text-sm leading-6 text-slate-300">Traffic patterns get tighter as your distance climbs. Save nitro for clean stretches and switch lanes early.</p></div>
          </aside>
        </section>
        <footer className="flex flex-wrap items-center justify-between gap-2 px-1 pt-4 text-[9px] font-semibold uppercase tracking-[.2em] text-slate-600"><span>NEON APEX / Arcade Racing</span><span>Built for the open road</span></footer>
      </div>
    </main>
  );
}
