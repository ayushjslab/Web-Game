import { Chess, type Move, type PieceSymbol, type Square } from "chess.js";

export type Difficulty = "casual" | "tactical" | "grandmaster";
export type Side = "w" | "b";
export type PieceView = { square: Square; color: Side; type: PieceSymbol };
export type LastMove = { from: Square; to: Square; captured?: PieceSymbol };

const VALUES: Record<PieceSymbol, number> = { p: 100, n: 320, b: 335, r: 500, q: 900, k: 20_000 };

const DEPTH: Record<Difficulty, number> = { casual: 1, tactical: 2, grandmaster: 3 };

const PIECE_SQUARE_TABLE: number[][] = [
  [0, 1, 2, 3, 3, 2, 1, 0],
  [1, 2, 3, 4, 4, 3, 2, 1],
  [2, 3, 5, 6, 6, 5, 3, 2],
  [3, 4, 6, 8, 8, 6, 4, 3],
  [3, 4, 6, 8, 8, 6, 4, 3],
  [2, 3, 5, 6, 6, 5, 3, 2],
  [1, 2, 3, 4, 4, 3, 2, 1],
  [0, 1, 2, 3, 3, 2, 1, 0],
];

function positionalBonus(type: PieceSymbol, row: number, col: number, color: Side): number {
  const rank = color === "w" ? 7 - row : row;
  const center = PIECE_SQUARE_TABLE[row]?.[col] ?? 0;
  if (type === "p") return rank * 8 + center * 3;
  if (type === "n") return center * 13;
  if (type === "b") return center * 7;
  if (type === "q") return center * 3;
  if (type === "k") return rank < 2 ? center * -5 : center * 2;
  return center * 2;
}

function evaluate(chess: Chess): number {
  if (chess.isCheckmate()) return chess.turn() === "w" ? -100_000 : 100_000;
  if (chess.isDraw()) return 0;
  let score = 0;
  const board = chess.board();
  for (let row = 0; row < 8; row += 1) {
    for (let col = 0; col < 8; col += 1) {
      const piece = board[row][col];
      if (!piece) continue;
      const value = VALUES[piece.type] + positionalBonus(piece.type, row, col, piece.color);
      score += piece.color === "w" ? value : -value;
    }
  }
  return score;
}

function search(chess: Chess, depth: number, alpha: number, beta: number, maximizing: boolean): number {
  if (depth === 0 || chess.isGameOver()) return evaluate(chess);
  const moves = chess.moves({ verbose: true });
  if (maximizing) {
    let best = -Infinity;
    for (const move of moves) {
      const child = new Chess(chess.fen());
      child.move({ from: move.from, to: move.to, promotion: move.promotion });
      best = Math.max(best, search(child, depth - 1, alpha, beta, false));
      alpha = Math.max(alpha, best);
      if (beta <= alpha) break;
    }
    return best;
  }
  let best = Infinity;
  for (const move of moves) {
    const child = new Chess(chess.fen());
    child.move({ from: move.from, to: move.to, promotion: move.promotion });
    best = Math.min(best, search(child, depth - 1, alpha, beta, true));
    beta = Math.min(beta, best);
    if (beta <= alpha) break;
  }
  return best;
}

export function chooseBotMove(fen: string, difficulty: Difficulty): Move | null {
  const chess = new Chess(fen);
  const moves = chess.moves({ verbose: true });
  if (moves.length === 0) return null;
  const depth = DEPTH[difficulty];
  const maximizing = chess.turn() === "w";
  let bestScore = maximizing ? -Infinity : Infinity;
  let bestMoves: Move[] = [];
  for (const move of moves) {
    const child = new Chess(fen);
    child.move({ from: move.from, to: move.to, promotion: move.promotion });
    const score = search(child, depth - 1, -Infinity, Infinity, !maximizing);
    if ((maximizing && score > bestScore) || (!maximizing && score < bestScore)) {
      bestScore = score;
      bestMoves = [move];
    } else if (score === bestScore) {
      bestMoves.push(move);
    }
  }
  return bestMoves[Math.floor(Math.random() * bestMoves.length)] ?? null;
}

export function getPieceViews(chess: Chess): PieceView[] {
  const result: PieceView[] = [];
  chess.board().forEach((row, rowIndex) => row.forEach((piece, colIndex) => {
    if (piece) {
      const file = String.fromCharCode(97 + colIndex);
      const rank = String(8 - rowIndex);
      result.push({ square: `${file}${rank}` as Square, color: piece.color, type: piece.type });
    }
  }));
  return result;
}

export function getMaterialBalance(chess: Chess): { white: number; black: number; whiteCount: number; blackCount: number } {
  const balance = { white: 0, black: 0, whiteCount: 0, blackCount: 0 };
  chess.history({ verbose: true }).forEach((move) => {
    if (!move.captured) return;
    const value = VALUES[move.captured];
    if (move.color === "w") { balance.white += value; balance.whiteCount += 1; }
    else { balance.black += value; balance.blackCount += 1; }
  });
  return balance;
}

export function getGameStatus(chess: Chess): string {
  if (chess.isCheckmate()) return `Checkmate — ${chess.turn() === "w" ? "Black" : "White"} wins`;
  if (chess.isStalemate()) return "Stalemate — drawn game";
  if (chess.isThreefoldRepetition()) return "Draw — threefold repetition";
  if (chess.isInsufficientMaterial()) return "Draw — insufficient material";
  if (chess.isDraw()) return "Draw";
  if (chess.isCheck()) return `${chess.turn() === "w" ? "White" : "Black"} is in check`;
  return `${chess.turn() === "w" ? "White" : "Black"} to move`;
}

export function getLegalMoves(chess: Chess, square: Square): Move[] {
  return chess.moves({ square, verbose: true });
}

export function getPromotionMove(move: Move): boolean {
  return move.promotion !== undefined;
}
