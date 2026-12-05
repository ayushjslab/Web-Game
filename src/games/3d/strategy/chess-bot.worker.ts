import { chooseBotMove, type Difficulty } from "./chess-engine";

type BotRequest = {
  fen: string;
  difficulty: Difficulty;
  requestId: number;
};

type BotResponse = {
  fen: string;
  requestId: number;
  move: { from: string; to: string; promotion?: string } | null;
};

const workerScope = self as unknown as {
  onmessage: ((event: MessageEvent<BotRequest>) => void) | null;
  postMessage: (message: BotResponse) => void;
};

workerScope.onmessage = (event) => {
  const { fen, difficulty, requestId } = event.data;
  try {
    const move = chooseBotMove(fen, difficulty);
    workerScope.postMessage({
      fen,
      requestId,
      move: move
        ? {
            from: move.from,
            to: move.to,
            ...(move.promotion ? { promotion: move.promotion } : {}),
          }
        : null,
    });
  } catch {
    workerScope.postMessage({ fen, requestId, move: null });
  }
};
