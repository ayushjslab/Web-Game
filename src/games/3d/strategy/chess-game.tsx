"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Chess, type Square } from "chess.js";
import {
  Bot, ChevronRight, Crown, Eye, FlipHorizontal2, History, RotateCcw, Settings2, Swords, Trophy, Users, Volume2, VolumeX, X,
} from "lucide-react";
import { ChessScene, type CameraPreset, type ChessTheme } from "./chess-scene";
import {
  getGameStatus, getLegalMoves, getMaterialBalance, getPieceViews, type Difficulty, type LastMove,
} from "./chess-engine";

type Mode = "bot" | "local";
type Promotion = "q" | "r" | "b" | "n";
type PendingPromotion = { from: Square; to: Square } | null;

const THEME_LABELS: Record<ChessTheme, string> = {
  obsidian: "Obsidian & Brushed Gold",
  neon: "Frosted Glass & Neon",
  walnut: "Classic Walnut & Marble",
};

function pieceGlyph(piece: string): string {
  const glyphs: Record<string, string> = { p: "♟", n: "♞", b: "♝", r: "♜", q: "♛", k: "♚" };
  return glyphs[piece] ?? "·";
}

let sharedAudioContext: AudioContext | null = null;

function playSynth(kind: "move" | "capture" | "check" | "castle" | "promote"): void {
  if (typeof window === "undefined") return;
  const AudioContextClass = window.AudioContext;
  if (!AudioContextClass) return;
  try {
    sharedAudioContext ??= new AudioContextClass();
    const context = sharedAudioContext;
    if (context.state === "suspended") void context.resume().catch(() => undefined);
    const now = context.currentTime;
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    oscillator.connect(gain);
    gain.connect(context.destination);
    const settings = {
      move: { wave: "triangle" as OscillatorType, start: 210, end: 125, duration: 0.075, volume: 0.12 },
      capture: { wave: "sine" as OscillatorType, start: 105, end: 48, duration: 0.18, volume: 0.2 },
      check: { wave: "sine" as OscillatorType, start: 660, end: 880, duration: 0.28, volume: 0.12 },
      castle: { wave: "triangle" as OscillatorType, start: 280, end: 190, duration: 0.13, volume: 0.13 },
      promote: { wave: "sine" as OscillatorType, start: 440, end: 990, duration: 0.34, volume: 0.14 },
    }[kind];
    oscillator.type = settings.wave;
    oscillator.frequency.setValueAtTime(settings.start, now);
    oscillator.frequency.exponentialRampToValueAtTime(Math.max(35, settings.end), now + settings.duration);
    gain.gain.setValueAtTime(settings.volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + settings.duration);
    oscillator.start(now);
    oscillator.stop(now + settings.duration + 0.02);
    oscillator.onended = () => {
      oscillator.disconnect();
      gain.disconnect();
    };
  } catch {
    // Audio is an enhancement; a browser audio failure must not interrupt a chess move.
  }
}

function formatAdvantage(value: number): string {
  if (value === 0) return "EVEN";
  return `${value > 0 ? "+" : "−"}${(Math.abs(value) / 100).toFixed(value % 100 === 0 ? 0 : 1)}`;
}

export function ChessGame() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const sceneRef = useRef<ChessScene | null>(null);
  const chessRef = useRef<Chess>(new Chess());
  const lastMoveRef = useRef<LastMove | null>(null);
  const botTimerRef = useRef<number | null>(null);
  const botWorkerRef = useRef<Worker | null>(null);
  const botRequestRef = useRef(0);
  const [botError, setBotError] = useState<string | null>(null);
  const [fen, setFen] = useState(chessRef.current.fen());
  const [mode, setMode] = useState<Mode>("bot");
  const [difficulty, setDifficulty] = useState<Difficulty>("tactical");
  const [theme, setTheme] = useState<ChessTheme>("obsidian");
  const [started, setStarted] = useState(false);
  const [selected, setSelected] = useState<Square | null>(null);
  const [legalTargets, setLegalTargets] = useState<Square[]>([]);
  const [hovered, setHovered] = useState<string | null>(null);
  const [pendingPromotion, setPendingPromotion] = useState<PendingPromotion>(null);
  const [moveLogOpen, setMoveLogOpen] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [rotateAfterTurn, setRotateAfterTurn] = useState(false);
  const [cameraPreset, setCameraPreset] = useState<CameraPreset>("player");
  const [fenVersion, setFenVersion] = useState(0);
  const [showSettings, setShowSettings] = useState(false);
  const handleSquareClickRef = useRef<(square: Square) => void>(() => undefined);
  const commitMoveRef = useRef<(from: Square, to: Square, promotion?: Promotion) => void>(() => undefined);

  const chess = chessRef.current;
  const gameOver = chess.isGameOver();
  const status = getGameStatus(chess);
  const moveHistory = chess.history();
  const turn = chess.turn();
  const material = getMaterialBalance(chess);
  const advantage = material.white - material.black;
  const whiteActive = turn === "w" && !gameOver;
  const blackActive = turn === "b" && !gameOver;
  const isBotTurn = mode === "bot" && turn === "b" && started && !gameOver;

  const checkSquare = useMemo(() => {
    if (!chess.isCheck()) return null;
    const king = chess.board().flatMap((row, rowIndex) => row.map((piece, colIndex) => (
      piece?.type === "k" && piece.color === chess.turn()
        ? `${String.fromCharCode(97 + colIndex)}${8 - rowIndex}`
        : null
    ))).find(Boolean);
    return king ?? null;
  }, [fen, chess]);

  const refreshPosition = useCallback(() => {
    const nextFen = chessRef.current.fen();
    setFen(nextFen);
    setFenVersion((version) => version + 1);
  }, []);

  const handleSceneSquare = useCallback((square: string | null, action: "hover" | "click") => {
    if (action === "hover") {
      setHovered(square);
      return;
    }
    if (square) handleSquareClickRef.current(square as Square);
  }, []);

  const handleSquareClick = useCallback((square: Square) => {
    const current = chessRef.current;
    if (!started || current.isGameOver() || pendingPromotion || (mode === "bot" && current.turn() === "b")) return;
    if (selected) {
      const candidate = getLegalMoves(current, selected).find((move) => move.to === square);
      if (candidate) {
        if (candidate.flags.includes("p")) {
          setPendingPromotion({ from: selected, to: square });
          return;
        }
        commitMoveRef.current(selected, square);
        return;
      }
    }
    const piece = current.get(square);
    if (piece && piece.color === current.turn()) {
      setSelected(square);
      setLegalTargets(getLegalMoves(current, square).map((move) => move.to));
    } else {
      setSelected(null);
      setLegalTargets([]);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [started, mode, pendingPromotion, selected]);

  handleSquareClickRef.current = handleSquareClick;

  const commitMove = useCallback((from: Square, to: Square, promotion?: Promotion) => {
    const current = chessRef.current;
    try {
      const move = current.move({ from, to, ...(promotion ? { promotion } : {}) });
      if (!move) return;
      lastMoveRef.current = { from: move.from, to: move.to, ...(move.captured ? { captured: move.captured } : {}) };
      setSelected(null);
      setLegalTargets([]);
      setPendingPromotion(null);
      refreshPosition();
      if (soundEnabled) {
        playSynth(move.promotion ? "promote" : move.flags.includes("k") || move.flags.includes("q") ? "castle" : move.captured ? "capture" : "move");
        if (current.isCheck() && !current.isCheckmate()) window.setTimeout(() => playSynth("check"), 100);
      }
      if (mode === "local" && rotateAfterTurn) window.setTimeout(() => sceneRef.current?.flipBoard(), 80);
    } catch {
      setSelected(null);
      setLegalTargets([]);
    }
  }, [refreshPosition, soundEnabled, mode, rotateAfterTurn]);

  const startMatch = useCallback((nextMode: Mode) => {
    if (botTimerRef.current !== null) window.clearTimeout(botTimerRef.current);
    chessRef.current = new Chess();
    lastMoveRef.current = null;
    setMode(nextMode);
    setBotError(null);
    setStarted(true);
    setSelected(null);
    setLegalTargets([]);
    setPendingPromotion(null);
    setMoveLogOpen(false);
    setFen(chessRef.current.fen());
    setFenVersion((version) => version + 1);
    sceneRef.current?.setAutoRotate(false);
    sceneRef.current?.setCameraPreset("player");
  }, []);

  commitMoveRef.current = commitMove;

  const resetMatch = useCallback(() => {
    if (botTimerRef.current !== null) window.clearTimeout(botTimerRef.current);
    chessRef.current = new Chess();
    lastMoveRef.current = null;
    setBotError(null);
    setSelected(null);
    setLegalTargets([]);
    setPendingPromotion(null);
    setFen(chessRef.current.fen());
    setFenVersion((version) => version + 1);
    if (soundEnabled) playSynth("move");
  }, [soundEnabled]);

  const undoMove = useCallback(() => {
    if (botTimerRef.current !== null) window.clearTimeout(botTimerRef.current);
    const current = chessRef.current;
    if (current.history().length === 0) return;
    current.undo();
    if (mode === "bot" && current.history().length > 0 && current.turn() === "b") current.undo();
    lastMoveRef.current = null;
    setSelected(null);
    setLegalTargets([]);
    setPendingPromotion(null);
    refreshPosition();
  }, [mode, refreshPosition]);

  const chooseTheme = useCallback((next: ChessTheme) => {
    setTheme(next);
    sceneRef.current?.setTheme(next);
  }, []);

  const cycleCamera = useCallback(() => {
    const presets: CameraPreset[] = ["player", "top", "cinematic"];
    const next = presets[(presets.indexOf(cameraPreset) + 1) % presets.length];
    setCameraPreset(next);
    sceneRef.current?.setCameraPreset(next);
  }, [cameraPreset]);

  useEffect(() => {
    if (!canvasRef.current) return;
    const scene = new ChessScene(canvasRef.current, handleSceneSquare);
    sceneRef.current = scene;
    scene.setPieces(getPieceViews(chessRef.current));
    scene.setAutoRotate(true);
    return () => {
      scene.dispose();
      sceneRef.current = null;
    };
  }, [handleSceneSquare]);

  useEffect(() => {
    const scene = sceneRef.current;
    if (!scene) return;
    scene.setPieces(getPieceViews(chessRef.current), lastMoveRef.current);
    lastMoveRef.current = null;
  }, [fen, fenVersion]);

  useEffect(() => {
    sceneRef.current?.setHighlights(selected, legalTargets, checkSquare, hovered);
  }, [selected, legalTargets, checkSquare, hovered]);

  useEffect(() => {
    const worker = new Worker(new URL("./chess-bot.worker.ts", import.meta.url), { type: "module" });
    botWorkerRef.current = worker;
    worker.onmessage = (event: MessageEvent<{
      requestId: number;
      fen: string;
      move: { from: Square; to: Square; promotion?: Promotion } | null;
    }>) => {
      const result = event.data;
      if (result.requestId !== botRequestRef.current) return;
      if (chessRef.current.fen() !== result.fen || chessRef.current.isGameOver()) return;
      if (result.move) commitMoveRef.current(result.move.from, result.move.to, result.move.promotion);
    };
    worker.onerror = () => {
      setBotError("The chess engine could not start. Refresh the game to retry.");
    };
    return () => {
      botRequestRef.current += 1;
      worker.terminate();
      if (botWorkerRef.current === worker) botWorkerRef.current = null;
    };
  }, []);

  useEffect(() => {
    if (!isBotTurn || botError) return;
    const snapshot = chessRef.current.fen();
    const requestId = ++botRequestRef.current;
    botTimerRef.current = window.setTimeout(() => {
      if (chessRef.current.fen() !== snapshot || chessRef.current.isGameOver()) return;
      botWorkerRef.current?.postMessage({ fen: snapshot, difficulty, requestId });
    }, 520);
    return () => {
      if (botTimerRef.current !== null) window.clearTimeout(botTimerRef.current);
      botRequestRef.current += 1;
    };
  }, [isBotTurn, fen, difficulty, botError]);

  useEffect(() => () => {
    if (botTimerRef.current !== null) window.clearTimeout(botTimerRef.current);
  }, []);

  const whiteAdvantage = formatAdvantage(advantage);
  const blackAdvantage = formatAdvantage(-advantage);
  const whiteName = mode === "bot" ? "YOU · WHITE" : "PLAYER 01";
  const blackName = mode === "bot" ? "ENGINE · BLACK" : "PLAYER 02";

  return (
    <main className="fixed inset-0 h-[100dvh] w-screen overflow-hidden bg-[#070a11] font-sans text-white selection:bg-cyan-300/30">
      <canvas ref={canvasRef} className="absolute inset-0 h-full w-full touch-none" aria-label="Interactive 3D chessboard" />
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_center,transparent_34%,rgba(3,6,12,.35)_100%)]" />
      <div className="pointer-events-none absolute inset-x-0 top-0 h-32 bg-gradient-to-b from-[#060910]/80 to-transparent" />
      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-40 bg-gradient-to-t from-[#060910]/90 to-transparent" />

      <div className="pointer-events-none absolute left-5 top-5 z-10 flex items-center gap-3 sm:left-8 sm:top-7">
        <div className="grid h-10 w-10 place-items-center rounded-xl border border-amber-300/25 bg-black/40 text-amber-200 shadow-[0_0_24px_rgba(221,173,91,.12)]">
          <Crown size={20} />
        </div>
        <div>
          <p className="text-[10px] font-bold uppercase tracking-[.34em] text-amber-200/80">Grandmaster Series</p>
          <p className="text-sm font-semibold tracking-[.12em] text-white/90">CHESS / 3D</p>
        </div>
      </div>

      <div className="absolute right-5 top-5 z-10 flex items-center gap-2 sm:right-8 sm:top-7">
        <div className="hidden rounded-full border border-white/10 bg-black/35 px-3 py-2 text-[10px] font-semibold tracking-[.2em] text-white/50 backdrop-blur-xl sm:block">LIVE BOARD · WEBGL</div>
        <button type="button" onClick={() => setShowSettings((value) => !value)} aria-label="Open settings" className="grid h-10 w-10 place-items-center rounded-xl border border-white/10 bg-black/45 text-white/70 backdrop-blur-xl transition hover:border-white/25 hover:text-white">
          <Settings2 size={17} />
        </button>
      </div>

      <div className="absolute left-5 top-24 z-10 w-[min(250px,42vw)] sm:left-8 sm:top-28">
        <PlayerBadge name={whiteName} side="WHITE" active={whiteActive} score={whiteAdvantage} captured={material.whiteCount} bot={false} />
      </div>
      <div className="absolute right-5 top-24 z-10 w-[min(250px,42vw)] sm:right-8 sm:top-28">
        <PlayerBadge name={blackName} side="BLACK" active={blackActive} score={blackAdvantage} captured={material.blackCount} bot={mode === "bot"} />
      </div>

      <div className="absolute bottom-28 left-1/2 z-10 w-max max-w-[calc(100vw-2rem)] -translate-x-1/2 sm:bottom-8">
        <div className="flex items-center gap-1.5 rounded-2xl border border-white/10 bg-[#0a0e18]/75 p-2 shadow-[0_18px_70px_rgba(0,0,0,.5)] backdrop-blur-2xl sm:gap-2 sm:p-2.5">
          <ToolButton icon={<RotateCcw size={17} />} label="Undo move" onClick={undoMove} disabled={moveHistory.length === 0} />
          <ToolButton icon={<Swords size={17} />} label="Reset match" onClick={resetMatch} />
          <ToolButton icon={<Eye size={17} />} label="Camera angle" onClick={cycleCamera} />
          <ToolButton icon={<FlipHorizontal2 size={17} />} label="Flip board" onClick={() => sceneRef.current?.flipBoard()} />
          <ToolButton icon={soundEnabled ? <Volume2 size={17} /> : <VolumeX size={17} />} label="Sound" onClick={() => setSoundEnabled((value) => !value)} />
          <span className="mx-1 hidden h-7 w-px bg-white/10 sm:block" />
          <ToolButton icon={<History size={17} />} label="Move history" onClick={() => setMoveLogOpen((value) => !value)} active={moveLogOpen} />
        </div>
      </div>

      {botError && <div role="alert" className="absolute left-1/2 top-1/2 z-30 -translate-x-1/2 rounded-xl border border-rose-300/25 bg-[#240f18]/95 px-4 py-3 text-center text-xs text-rose-100 shadow-2xl">{botError}</div>}

      <div className="absolute bottom-6 left-5 z-10 hidden max-w-[35vw] sm:block">
        <div className="flex items-center gap-2 text-[10px] font-medium tracking-[.16em] text-white/35">
          <span className={`h-1.5 w-1.5 rounded-full ${gameOver ? "bg-amber-300" : "bg-emerald-400 shadow-[0_0_9px_#34d399]"}`} />
          {status.toUpperCase()}
        </div>
        <p className="mt-1 text-[10px] text-white/25">DRAG TO ORBIT · SCROLL TO ZOOM · SELECT A PIECE TO VIEW LEGAL MOVES</p>
      </div>

      {showSettings && (
        <div className="absolute right-5 top-[4.5rem] z-30 w-64 rounded-2xl border border-white/10 bg-[#0b101c]/95 p-4 shadow-2xl backdrop-blur-2xl sm:right-8">
          <div className="mb-3 flex items-center justify-between"><p className="text-xs font-bold uppercase tracking-[.2em] text-white/60">Game settings</p><button onClick={() => setShowSettings(false)} aria-label="Close settings"><X size={15} className="text-white/50" /></button></div>
          <label className="mb-2 block text-[10px] font-semibold uppercase tracking-widest text-white/40">Board finish</label>
          <select value={theme} onChange={(event) => chooseTheme(event.target.value as ChessTheme)} className="mb-4 w-full rounded-lg border border-white/10 bg-white/5 px-3 py-2 text-xs text-white outline-none">
            {Object.entries(THEME_LABELS).map(([value, label]) => <option key={value} value={value} className="bg-[#111827]">{label}</option>)}
          </select>
          {mode === "bot" && <><label className="mb-2 block text-[10px] font-semibold uppercase tracking-widest text-white/40">AI difficulty</label><select value={difficulty} onChange={(event) => setDifficulty(event.target.value as Difficulty)} className="w-full rounded-lg border border-white/10 bg-white/5 px-3 py-2 text-xs text-white outline-none"><option value="casual" className="bg-[#111827]">Casual</option><option value="tactical" className="bg-[#111827]">Tactical</option><option value="grandmaster" className="bg-[#111827]">Grandmaster</option></select></>}
          {mode === "local" && <label className="mt-4 flex items-center justify-between text-xs text-white/65"><span>Rotate after each turn</span><input type="checkbox" checked={rotateAfterTurn} onChange={(event) => setRotateAfterTurn(event.target.checked)} className="accent-cyan-300" /></label>}
        </div>
      )}

      {moveLogOpen && (
        <aside className="absolute bottom-28 right-5 z-20 flex max-h-[55vh] w-72 flex-col overflow-hidden rounded-2xl border border-white/10 bg-[#090e19]/90 shadow-2xl backdrop-blur-2xl sm:bottom-24 sm:right-8">
          <div className="flex items-center justify-between border-b border-white/10 px-4 py-3"><div className="flex items-center gap-2"><History size={15} className="text-amber-200" /><p className="text-[10px] font-bold uppercase tracking-[.2em] text-white/70">Move notation</p></div><button onClick={() => setMoveLogOpen(false)} aria-label="Close move log"><X size={15} className="text-white/50" /></button></div>
          <div className="grid grid-cols-[32px_1fr_1fr] gap-x-2 border-b border-white/5 px-4 py-2 text-[9px] font-bold uppercase tracking-widest text-white/30"><span>#</span><span>White</span><span>Black</span></div>
          <div className="min-h-20 overflow-y-auto p-2">
            {Array.from({ length: Math.ceil(moveHistory.length / 2) }, (_, index) => (
              <div key={index} className="grid grid-cols-[32px_1fr_1fr] gap-x-2 rounded-lg px-2 py-2 text-xs even:bg-white/[.035]"><span className="font-mono text-white/30">{index + 1}.</span><span className="font-medium text-white/80">{moveHistory[index * 2] ?? "—"}</span><span className="font-medium text-white/55">{moveHistory[index * 2 + 1] ?? "—"}</span></div>
            ))}
            {moveHistory.length === 0 && <p className="px-3 py-6 text-center text-xs text-white/35">Moves will appear here.</p>}
          </div>
        </aside>
      )}

      <div className="absolute bottom-[5.7rem] left-1/2 z-10 -translate-x-1/2 whitespace-nowrap rounded-full border border-white/10 bg-black/35 px-4 py-2 text-[10px] font-semibold tracking-[.16em] text-white/55 backdrop-blur-xl sm:bottom-24">
        <span className={`mr-2 inline-block h-1.5 w-1.5 rounded-full align-middle ${gameOver ? "bg-amber-300" : "bg-cyan-300"}`} />
        {botError ? "ENGINE UNAVAILABLE" : isBotTurn ? "ENGINE THINKING…" : status.toUpperCase()}
      </div>

      {!started && (
        <div className="absolute inset-0 z-20 grid place-items-center bg-[#050812]/25 px-4 backdrop-blur-[2px]">
          <div className="relative w-full max-w-xl overflow-hidden rounded-[2rem] border border-white/15 bg-[#0b101c]/75 p-7 text-center shadow-[0_35px_120px_rgba(0,0,0,.7)] backdrop-blur-2xl sm:p-10">
            <div className="pointer-events-none absolute -right-16 -top-24 h-64 w-64 rounded-full bg-amber-300/10 blur-[85px]" />
            <div className="pointer-events-none absolute -bottom-28 -left-20 h-64 w-64 rounded-full bg-cyan-400/10 blur-[85px]" />
            <div className="relative">
              <div className="mx-auto mb-5 grid h-16 w-16 place-items-center rounded-2xl border border-amber-200/25 bg-amber-200/10 text-amber-100 shadow-[0_0_55px_rgba(222,177,100,.16)]"><Crown size={30} /></div>
              <p className="text-[10px] font-bold uppercase tracking-[.42em] text-amber-200/80">The royal arena</p>
              <h1 className="mt-3 text-4xl font-black tracking-[.08em] text-white sm:text-6xl">CHECK<span className="text-amber-200">.</span></h1>
              <p className="mx-auto mt-3 max-w-sm text-sm leading-6 text-white/55">A timeless battle of strategy, rendered in three dimensions. Take your seat at the board.</p>
              <div className="mx-auto mt-7 grid max-w-sm gap-3">
                <button onClick={() => startMatch("bot")} className="group flex items-center justify-between rounded-xl border border-amber-200/30 bg-gradient-to-r from-amber-200/20 to-amber-100/5 px-5 py-4 text-left transition hover:border-amber-100/60 hover:from-amber-200/30"><span className="flex items-center gap-3"><Bot size={19} className="text-amber-100" /><span><span className="block text-sm font-bold text-white">Play vs. Bot</span><span className="mt-0.5 block text-[10px] tracking-wider text-white/45">CHALLENGE THE ENGINE</span></span></span><ChevronRight size={18} className="text-amber-100/60 transition group-hover:translate-x-1" /></button>
                <button onClick={() => startMatch("local")} className="group flex items-center justify-between rounded-xl border border-white/10 bg-white/[.045] px-5 py-4 text-left transition hover:border-white/25 hover:bg-white/[.08]"><span className="flex items-center gap-3"><Users size={19} className="text-cyan-200" /><span><span className="block text-sm font-bold text-white">2 Players</span><span className="mt-0.5 block text-[10px] tracking-wider text-white/45">PASS & PLAY LOCALLY</span></span></span><ChevronRight size={18} className="text-white/40 transition group-hover:translate-x-1" /></button>
              </div>
              <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
                <span className="text-[9px] font-bold uppercase tracking-[.2em] text-white/35">Board theme</span>
                <select value={theme} onChange={(event) => chooseTheme(event.target.value as ChessTheme)} className="max-w-[230px] rounded-full border border-white/10 bg-white/5 px-3 py-2 text-[10px] text-white/75 outline-none"><option value="obsidian" className="bg-[#111827]">Obsidian & Brushed Gold</option><option value="neon" className="bg-[#111827]">Frosted Glass & Neon</option><option value="walnut" className="bg-[#111827]">Classic Walnut & Marble</option></select>
              </div>
              <p className="mt-6 text-[9px] font-medium tracking-[.22em] text-white/25">THREE.JS · CHESS.JS · WEB AUDIO</p>
            </div>
          </div>
        </div>
      )}

      {pendingPromotion && (
        <div className="absolute inset-0 z-40 grid place-items-center bg-black/55 p-4 backdrop-blur-md">
          <div className="w-full max-w-sm rounded-2xl border border-amber-100/20 bg-[#0b101c]/95 p-5 shadow-2xl">
            <p className="text-[10px] font-bold uppercase tracking-[.25em] text-amber-200">Pawn promotion</p>
            <h2 className="mt-2 text-xl font-bold">Choose your piece</h2>
            <div className="mt-5 grid grid-cols-4 gap-2">
              {(["q", "r", "b", "n"] as Promotion[]).map((piece) => <button key={piece} onClick={() => commitMove(pendingPromotion.from, pendingPromotion.to, piece)} className="grid aspect-square place-items-center rounded-xl border border-white/10 bg-white/5 text-4xl text-amber-100 transition hover:border-amber-200/60 hover:bg-amber-200/10">{pieceGlyph(piece)}</button>)}
            </div>
          </div>
        </div>
      )}

      {gameOver && started && (
        <div className="absolute inset-0 z-30 grid place-items-center bg-black/35 p-4 backdrop-blur-[3px]">
          <div className="w-full max-w-sm rounded-2xl border border-amber-200/20 bg-[#0b101c]/90 p-7 text-center shadow-2xl backdrop-blur-2xl">
            <Trophy size={28} className="mx-auto text-amber-200" />
            <p className="mt-3 text-[10px] font-bold uppercase tracking-[.3em] text-amber-200">Match concluded</p>
            <h2 className="mt-2 text-2xl font-black">{status}</h2>
            <p className="mt-2 text-xs text-white/45">{chess.isCheckmate() ? "A decisive finish. The king has fallen." : "A hard-fought game. The board is level."}</p>
            <button onClick={resetMatch} className="mt-6 w-full rounded-xl bg-amber-200 px-4 py-3 text-xs font-black uppercase tracking-[.15em] text-[#17120b] transition hover:bg-amber-100">Play again</button>
          </div>
        </div>
      )}
    </main>
  );
}

function PlayerBadge({ name, side, active, score, captured, bot }: { name: string; side: "WHITE" | "BLACK"; active: boolean; score: string; captured: number; bot: boolean }) {
  return (
    <div className={`rounded-2xl border px-3 py-3 shadow-[0_16px_55px_rgba(0,0,0,.28)] backdrop-blur-xl transition sm:px-4 ${active ? "border-amber-200/35 bg-[#121724]/85 shadow-[0_0_32px_rgba(226,182,105,.08)]" : "border-white/10 bg-[#090e18]/65"}`}>
      <div className="flex items-center gap-2.5">
        <div className={`grid h-9 w-9 shrink-0 place-items-center rounded-xl border text-sm ${side === "WHITE" ? "border-white/25 bg-white/10 text-white" : "border-violet-300/20 bg-violet-300/10 text-violet-200"}`}>{bot ? <Bot size={17} /> : side === "WHITE" ? "♔" : "♚"}</div>
        <div className="min-w-0 flex-1"><p className="truncate text-[10px] font-bold tracking-[.12em] text-white/85 sm:text-[11px]">{name}</p><p className="mt-0.5 text-[9px] font-medium tracking-[.18em] text-white/35">{side} SIDE</p></div>
        <div className="text-right"><p className={`font-mono text-sm font-bold ${score === "EVEN" ? "text-white/45" : "text-emerald-300"}`}>{score}</p><p className="text-[8px] tracking-widest text-white/25">{captured} CAPTURED</p></div>
      </div>
      <div className="mt-2 flex items-center gap-1.5"><span className={`h-1.5 w-1.5 rounded-full ${active ? "animate-pulse bg-amber-200 shadow-[0_0_9px_#f4d28b]" : "bg-white/15"}`} /><span className="text-[8px] font-bold tracking-[.18em] text-white/35">{active ? "ACTIVE TURN" : "STANDING BY"}</span></div>
    </div>
  );
}

function ToolButton({ icon, label, onClick, disabled = false, active = false }: { icon: ReactNode; label: string; onClick: () => void; disabled?: boolean; active?: boolean }) {
  return <button type="button" title={label} aria-label={label} disabled={disabled} onClick={onClick} className={`grid h-10 w-10 place-items-center rounded-xl transition sm:h-11 sm:w-11 ${disabled ? "cursor-not-allowed text-white/20" : active ? "bg-cyan-200/15 text-cyan-100" : "text-white/60 hover:bg-white/10 hover:text-white"}`}>{icon}</button>;
}
