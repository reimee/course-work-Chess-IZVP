import { useRef, useState, useCallback, useEffect } from "react";
import { initialBoard } from "../../Constants";
import { Piece, Position } from "../../models";
import { Board } from "../../models/Board";
import { Pawn } from "../../models/Pawn";
import { PieceType, TeamType } from "../../Types";
import Chessboard from "../Chessboard/Chessboard";
import ChessClock from "../ChessClock/ChessClock";
import MoveHistory, { MoveRecord, posToAlgebraic } from "../MoveHistory/MoveHistory";
import { GameMode, TimeControl, PlayerColor } from "../Menu/Menu";
import { useStockfish } from "../../hooks/useStockfish";
import { boardToFen } from "../../utils/boardToFen";
import { algebraicToPosition } from "../../utils/algebraicToPosition";
import { Howl } from "howler";

const moveSound      = new Howl({ src: ["/sounds/move-self.mp3"] });
const captureSound   = new Howl({ src: ["/sounds/capture.mp3"] });
const checkmateSound = new Howl({ src: ["/sounds/move-check.mp3"] });

interface RefereeProps {
  gameMode:    GameMode;
  timeControl: TimeControl;
  playerColor?: PlayerColor;
  onBackToMenu: () => void;
}

function tcToSeconds(tc: TimeControl): number {
  return tc === "none" ? 0 : parseInt(tc) * 60;
}

const PIECE_LETTER: Record<PieceType, string> = {
  [PieceType.PAWN]: "", [PieceType.KNIGHT]: "N", [PieceType.BISHOP]: "B",
  [PieceType.ROOK]: "R", [PieceType.QUEEN]: "Q", [PieceType.KING]: "K",
};

function buildNotation(piece: Piece, dest: Position, captured: boolean): string {
  if (piece.type === PieceType.PAWN && captured) {
    return `${"abcdefgh"[piece.position.x]}x${posToAlgebraic(dest.x, dest.y)}`;
  }
  return `${PIECE_LETTER[piece.type]}${captured ? "x" : ""}${posToAlgebraic(dest.x, dest.y)}`;
}

interface Snapshot { board: Board; whiteTime: number; blackTime: number; }

export default function Referee({ gameMode, timeControl, playerColor = "white", onBackToMenu }: RefereeProps) {
  const initialSeconds = tcToSeconds(timeControl);
  const hasTimer   = timeControl !== "none";
  const isVsAI     = gameMode === "vs-ai";
  // In vs-AI: player is white (TeamType.OUR), AI is black (TeamType.OPPONENT)
  const aiTeam     = TeamType.OPPONENT;
  const playerTeam = TeamType.OUR;

  const [board,         setBoard]         = useState<Board>(initialBoard.clone());
  const [boardHistory,  setBoardHistory]  = useState<Snapshot[]>([]);
  const [promotionPawn, setPromotionPawn] = useState<Piece>();
  const [isFlipped,     setIsFlipped]     = useState(false);
  const [clockRunning,  setClockRunning]  = useState(false);
  const [whiteTime,     setWhiteTime]     = useState(initialSeconds);
  const [blackTime,     setBlackTime]     = useState(initialSeconds);
  const [timeoutWinner, setTimeoutWinner] = useState<"white" | "black" | null>(null);
  const [moveRecords,   setMoveRecords]   = useState<MoveRecord[]>([]);
  const [aiThinking,    setAiThinking]    = useState(false);

  const modalRef          = useRef<HTMLDivElement>(null);
  const checkmateModalRef = useRef<HTMLDivElement>(null);
  const timeoutModalRef   = useRef<HTMLDivElement>(null);
  // Keep a ref to latest board for AI callback
  const boardRef = useRef(board);
  boardRef.current = board;

  const { status: sfStatus, getBestMove } = useStockfish({ skillLevel: 10, depth: 12, moveTimeMs: 1500 });

  const isWhiteTurn = board.totalTurns % 2 === 1;

  // ── AI move trigger ──────────────────────────────────────
  useEffect(() => {
    if (!isVsAI) return;
    if (sfStatus !== "ready") return;
    // AI plays as OPPONENT = black => totalTurns even
    const isAiTurn = board.totalTurns % 2 === 0;
    if (!isAiTurn) return;
    if (board.winningTeam !== undefined) return;

    setAiThinking(true);
    const fen = boardToFen(board.pieces, aiTeam, board.totalTurns);

    getBestMove(fen).then((best) => {
      setAiThinking(false);
      if (!best) return;

      const from = algebraicToPosition(best.from);
      const to   = algebraicToPosition(best.to);
      if (!from || !to) return;

      const aiPiece = boardRef.current.pieces.find(p =>
        p.samePosition(from) && p.team === aiTeam
      );
      if (!aiPiece) return;

      // Execute move through the same playMove pipeline
      executeMove(aiPiece, to, best.promotion);
    });
  }, [board.totalTurns, sfStatus, isVsAI]);

  // ── Clock handlers ───────────────────────────────────────
  const handleTick = useCallback((team: "white" | "black") => {
    if (team === "white") setWhiteTime(t => t - 1);
    else setBlackTime(t => t - 1);
  }, []);

  const handleTimeout = useCallback((team: "white" | "black") => {
    setClockRunning(false);
    setTimeoutWinner(team === "white" ? "black" : "white");
    timeoutModalRef.current?.classList.remove("hidden");
    checkmateSound.play();
  }, []);

  // ── Core move executor (shared by human + AI) ────────────
  function executeMove(
    playedPiece: Piece,
    destination: Position,
    promotionOverride?: string   // for AI promotion ("q","r","b","n")
  ): boolean {
    const currentBoard = boardRef.current;
    if (!playedPiece.possibleMoves) return false;

    const validMove = playedPiece.possibleMoves.some(m => m.samePosition(destination));
    if (!validMove) return false;

    const enPassantMove = isEnPassantMove(
      playedPiece.position, destination, playedPiece.type, playedPiece.team, currentBoard
    );
    const capturedPiece = currentBoard.pieces.find(
      p => p.samePosition(destination) && p.team !== playedPiece.team
    );
    const isCastle = playedPiece.isKing &&
      currentBoard.pieces.find(p => p.samePosition(destination) && p.isRook && p.team === playedPiece.team);

    const snapshot: Snapshot = { board: currentBoard.clone(), whiteTime, blackTime };
    let playedMoveIsValid = false;

    setBoard(() => {
      const clonedBoard = currentBoard.clone();
      clonedBoard.totalTurns += 1;
      playedMoveIsValid = clonedBoard.playMove(enPassantMove, validMove, playedPiece, destination);

      if (playedMoveIsValid) {
        capturedPiece ? captureSound.play() : moveSound.play();
        setBoardHistory(h => [...h, snapshot]);

        // Notation
        let notation = "";
        if (isCastle) {
          notation = destination.x > playedPiece.position.x ? "O-O" : "O-O-O";
        } else if (enPassantMove) {
          notation = `${"abcdefgh"[playedPiece.position.x]}x${posToAlgebraic(destination.x, destination.y)} e.p.`;
        } else {
          notation = buildNotation(playedPiece, destination, !!capturedPiece);
        }
        if (promotionOverride) notation += `=${promotionOverride.toUpperCase()}`;

        setMoveRecords(prev => {
          const turn = clonedBoard.totalTurns;
          if (turn % 2 === 0) {
            const moveNum = Math.floor(turn / 2);
            const updated = [...prev];
            const last = updated[updated.length - 1];
            if (last?.moveNumber === moveNum && !last.black) {
              updated[updated.length - 1] = { ...last, black: notation };
            } else {
              updated.push({ moveNumber: moveNum, black: notation });
            }
            return updated;
          } else {
            return [...prev, { moveNumber: Math.ceil(turn / 2), white: notation }];
          }
        });

        if (hasTimer && clonedBoard.totalTurns === 2) setClockRunning(true);
        if (!isVsAI && gameMode === "local-2p") setIsFlipped(clonedBoard.totalTurns % 2 === 0);
      }

      if (clonedBoard.winningTeam !== undefined) {
        setClockRunning(false);
        checkmateModalRef.current?.classList.remove("hidden");
        checkmateSound.play();
      }

      return clonedBoard;
    });

    // Promotion check (human pawn)
    const promotionRow = playedPiece.team === TeamType.OUR ? 7 : 0;
    if (!promotionOverride && destination.y === promotionRow && playedPiece.isPawn) {
      modalRef.current?.classList.remove("hidden");
      setPromotionPawn(() => { const c = playedPiece.clone(); c.position = destination.clone(); return c; });
    }
    // AI promotion: auto-promote to queen
    if (promotionOverride && playedMoveIsValid) {
      const pieceMap: Record<string, PieceType> = {
        q: PieceType.QUEEN, r: PieceType.ROOK, b: PieceType.BISHOP, n: PieceType.KNIGHT,
      };
      const pt = pieceMap[promotionOverride] ?? PieceType.QUEEN;
      setTimeout(() => promotePawn(pt), 50);
    }

    return playedMoveIsValid;
  }

  // ── Human playMove (called by Chessboard) ────────────────
  function playMove(playedPiece: Piece, destination: Position): boolean {
    if (isVsAI && playedPiece.team !== playerTeam) return false;
    if (playedPiece.team === TeamType.OUR      && board.totalTurns % 2 !== 1) return false;
    if (playedPiece.team === TeamType.OPPONENT && board.totalTurns % 2 !== 0) return false;
    return executeMove(playedPiece, destination);
  }

  // ── En passant ───────────────────────────────────────────
  function isEnPassantMove(
    init: Position, dest: Position, type: PieceType, team: TeamType, b: Board
  ): boolean {
    const dir = team === TeamType.OUR ? 1 : -1;
    if (type === PieceType.PAWN && Math.abs(dest.x - init.x) === 1 && dest.y - init.y === dir) {
      return !!b.pieces.find(p =>
        p.position.x === dest.x && p.position.y === dest.y - dir && p.isPawn && (p as Pawn).enPassant
      );
    }
    return false;
  }

  // ── Promotion ────────────────────────────────────────────
  function promotePawn(pieceType: PieceType) {
    if (!promotionPawn) return;
    setBoard(() => {
      const cloned = boardRef.current.clone();
      cloned.pieces = cloned.pieces.reduce((res, p) => {
        res.push(p.samePiecePosition(promotionPawn)
          ? new Piece(p.position.clone(), pieceType, p.team, true)
          : p);
        return res;
      }, [] as Piece[]);
      cloned.calculateAllMoves();
      return cloned;
    });
    modalRef.current?.classList.add("hidden");
  }

  // ── Undo ─────────────────────────────────────────────────
  function handleUndo() {
    if (boardHistory.length === 0) return;
    // In vs-AI mode: undo 2 half-moves (player + AI) so it's player's turn again
    const stepsBack = isVsAI ? Math.min(2, boardHistory.length) : 1;
    const prev = boardHistory[boardHistory.length - stepsBack];
    setBoardHistory(h => h.slice(0, -stepsBack));
    setBoard(prev.board);
    boardRef.current = prev.board;
    if (hasTimer) { setWhiteTime(prev.whiteTime); setBlackTime(prev.blackTime); }
    setMoveRecords(records => {
      let updated = [...records];
      for (let i = 0; i < stepsBack; i++) {
        if (updated.length === 0) break;
        const last = updated[updated.length - 1];
        if (last.black) { updated[updated.length - 1] = { ...last, black: undefined }; }
        else { updated.pop(); }
      }
      return updated;
    });
    checkmateModalRef.current?.classList.add("hidden");
  }

  // ── Restart ──────────────────────────────────────────────
  function restartGame() {
    checkmateModalRef.current?.classList.add("hidden");
    timeoutModalRef.current?.classList.add("hidden");
    const fresh = initialBoard.clone();
    setBoard(fresh);
    boardRef.current = fresh;
    setBoardHistory([]);
    setIsFlipped(false);
    setClockRunning(false);
    setWhiteTime(initialSeconds);
    setBlackTime(initialSeconds);
    setTimeoutWinner(null);
    setMoveRecords([]);
    setAiThinking(false);
  }

  const currentTeamLabel = isWhiteTurn ? "Білі" : "Чорні";
  const promTeam = promotionPawn?.team === TeamType.OUR ? "w" : "b";

  return (
    <div style={{ display: "flex", alignItems: "flex-start", gap: "16px" }}>

      {/* LEFT: Clock */}
      {hasTimer && (
        <div style={{ paddingTop: "52px" }}>
          <ChessClock
            whiteTime={whiteTime} blackTime={blackTime}
            isWhiteTurn={isWhiteTurn} isRunning={clockRunning}
            isFlipped={isFlipped} onTimeout={handleTimeout} onTick={handleTick}
          />
        </div>
      )}

      {/* CENTER: Board */}
      <div style={{ display: "flex", flexDirection: "column", alignItems: "center" }}>
        {/* Top bar */}
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: "12px", width: "800px" }}>
          <button onClick={onBackToMenu} style={btnStyle}>← Меню</button>
          <p style={{ color: "#ccc", fontSize: "16px", margin: 0 }}>
            {aiThinking
              ? <span style={{ color: "#e0a040" }}>🤖 AI думає...</span>
              : <>Хід: <strong style={{ color: "#a5c47c" }}>{currentTeamLabel}</strong></>
            }
            <span style={{ color: "#555", marginLeft: "10px", fontSize: "13px" }}>({board.totalTurns})</span>
          </p>
          <button onClick={() => setIsFlipped(f => !f)} style={btnStyle}>⇅ Перевернути</button>
        </div>

        {/* AI status bar */}
        {isVsAI && (
          <div style={{ width: "800px", marginBottom: "8px", textAlign: "center" }}>
            <span style={{
              fontSize: "11px", letterSpacing: "0.1em", textTransform: "uppercase",
              color: sfStatus === "ready" ? "#555" : sfStatus === "thinking" ? "#e0a040" : "#888",
            }}>
              Stockfish • {sfStatus === "loading" ? "Завантаження..." : sfStatus === "thinking" ? "Аналізує позицію..." : sfStatus === "error" ? "⚠ Помилка движка" : "Готовий"}
            </span>
          </div>
        )}

        {/* Promotion modal */}
        <div className="modal hidden" ref={modalRef}>
          <div className="modal-body">
            <img onClick={() => promotePawn(PieceType.ROOK)}   src={`/assets/images/rook_${promTeam}.png`}   alt="rook"   />
            <img onClick={() => promotePawn(PieceType.BISHOP)} src={`/assets/images/bishop_${promTeam}.png`} alt="bishop" />
            <img onClick={() => promotePawn(PieceType.KNIGHT)} src={`/assets/images/knight_${promTeam}.png`} alt="knight" />
            <img onClick={() => promotePawn(PieceType.QUEEN)}  src={`/assets/images/queen_${promTeam}.png`}  alt="queen"  />
          </div>
        </div>

        {/* Checkmate modal */}
        <div className="modal hidden" ref={checkmateModalRef}>
          <div className="modal-body">
            <div className="checkmate-body">
              <span>Перемога: {board.winningTeam === TeamType.OUR ? "Білі ♙" : "Чорні ♟"}</span>
              <button onClick={restartGame}>Грати знову</button>
            </div>
          </div>
        </div>

        {/* Timeout modal */}
        <div className="modal hidden" ref={timeoutModalRef}>
          <div className="modal-body">
            <div className="checkmate-body">
              <span>Час вийшов! Перемога: {timeoutWinner === "white" ? "Білі ♙" : "Чорні ♟"}</span>
              <button onClick={restartGame}>Грати знову</button>
            </div>
          </div>
        </div>

        <Chessboard playMove={playMove} pieces={board.pieces} isFlipped={isFlipped} />
      </div>

      {/* RIGHT: Move history */}
      <div style={{ paddingTop: "52px" }}>
        <MoveHistory
          moves={moveRecords}
          canUndo={boardHistory.length > 0 && !aiThinking}
          onUndo={handleUndo}
        />
      </div>
    </div>
  );
}

const btnStyle: React.CSSProperties = {
  background: "#2a2a2a", border: "1px solid #3a3a3a",
  borderRadius: "8px", color: "#ccc", padding: "8px 16px",
  fontSize: "13px", cursor: "pointer", fontFamily: "inherit",
};
