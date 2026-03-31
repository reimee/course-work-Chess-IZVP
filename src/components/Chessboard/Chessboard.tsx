import { useRef, useState } from "react";
import "./Chessboard.css";
import Tile from "../Tile/Tile";
import {
  VERTICAL_AXIS,
  HORIZONTAL_AXIS,
  GRID_SIZE,
} from "../../Constants";
import { Piece, Position } from "../../models";

interface Props {
  playMove: (piece: Piece, position: Position) => boolean;
  pieces: Piece[];
  isFlipped: boolean;
}

export default function Chessboard({ playMove, pieces, isFlipped }: Props) {
  const [activePiece, setActivePiece] = useState<HTMLElement | null>(null);
  const [grabPosition, setGrabPosition] = useState<Position>(new Position(-1, -1));
  const chessboardRef = useRef<HTMLDivElement>(null);

  function grabPiece(e: React.MouseEvent) {
    const element = e.target as HTMLElement;
    const chessboard = chessboardRef.current;
    if (element.classList.contains("chess-piece") && chessboard) {
      const rawX = Math.floor((e.clientX - chessboard.offsetLeft) / GRID_SIZE);
      const rawY = Math.abs(Math.ceil((e.clientY - chessboard.offsetTop - 800) / GRID_SIZE));

      // Convert visual coords to logical coords based on flip
      const grabX = isFlipped ? 7 - rawX : rawX;
      const grabY = isFlipped ? 7 - rawY : rawY;

      setGrabPosition(new Position(grabX, grabY));

      const x = e.clientX - GRID_SIZE / 2;
      const y = e.clientY - GRID_SIZE / 2;
      element.style.position = "absolute";
      element.style.left = `${x}px`;
      element.style.top = `${y}px`;

      setActivePiece(element);
    }
  }

  function movePiece(e: React.MouseEvent) {
    const chessboard = chessboardRef.current;
    if (activePiece && chessboard) {
      const minX = chessboard.offsetLeft - 25;
      const minY = chessboard.offsetTop - 25;
      const maxX = chessboard.offsetLeft + chessboard.clientWidth - 75;
      const maxY = chessboard.offsetTop + chessboard.clientHeight - 75;
      const x = e.clientX - 50;
      const y = e.clientY - 50;
      activePiece.style.position = "absolute";

      activePiece.style.left = `${Math.min(Math.max(x, minX), maxX)}px`;
      activePiece.style.top = `${Math.min(Math.max(y, minY), maxY)}px`;
    }
  }

  function dropPiece(e: React.MouseEvent) {
    const chessboard = chessboardRef.current;
    if (activePiece && chessboard) {
      const rawX = Math.floor((e.clientX - chessboard.offsetLeft) / GRID_SIZE);
      const rawY = Math.abs(Math.ceil((e.clientY - chessboard.offsetTop - 800) / GRID_SIZE));

      // Convert visual drop coords to logical coords
      const x = isFlipped ? 7 - rawX : rawX;
      const y = isFlipped ? 7 - rawY : rawY;

      const currentPiece = pieces.find((p) => p.samePosition(grabPosition));

      if (currentPiece) {
        const success = playMove(currentPiece.clone(), new Position(x, y));
        if (!success) {
          activePiece.style.position = "relative";
          activePiece.style.removeProperty("top");
          activePiece.style.removeProperty("left");
        }
      }
      setActivePiece(null);
    }
  }

  let board = [];

  // When flipped: render from row 0..7 (bottom = row 7 visually becomes row 0)
  const rowOrder = isFlipped
    ? Array.from({ length: 8 }, (_, i) => i)           // 0..7
    : Array.from({ length: 8 }, (_, i) => 7 - i);      // 7..0

  const colOrder = isFlipped
    ? Array.from({ length: 8 }, (_, i) => 7 - i)       // 7..0
    : Array.from({ length: 8 }, (_, i) => i);           // 0..7

  for (const j of rowOrder) {
    for (const i of colOrder) {
      const number = j + i + 2;
      const piece = pieces.find((p) => p.samePosition(new Position(i, j)));
      let image = piece ? piece.image : undefined;

      let currentPiece = activePiece != null ? pieces.find(p => p.samePosition(grabPosition)) : undefined;
      let highlight = currentPiece?.possibleMoves
        ? currentPiece.possibleMoves.some(p => p.samePosition(new Position(i, j)))
        : false;

      board.push(<Tile key={`${j},${i}`} image={image} number={number} highlight={highlight} />);
    }
  }

  return (
    <div
      onMouseMove={movePiece}
      onMouseDown={grabPiece}
      onMouseUp={dropPiece}
      id="chessboard"
      ref={chessboardRef}
    >
      {board}
    </div>
  );
}
