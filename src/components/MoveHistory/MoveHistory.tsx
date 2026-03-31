import "./MoveHistory.css";

export interface MoveRecord {
  moveNumber: number;
  white?: string;
  black?: string;
}

interface Props {
  moves: MoveRecord[];
  canUndo: boolean;
  onUndo: () => void;
}

const FILES = ["a","b","c","d","e","f","g","h"];
const RANKS = ["1","2","3","4","5","6","7","8"];

export function posToAlgebraic(x: number, y: number): string {
  return `${FILES[x] ?? "?"}${RANKS[y] ?? "?"}`;
}

export default function MoveHistory({ moves, canUndo, onUndo }: Props) {
  return (
    <div className="move-history">
      <div className="mh-header">
        <span className="mh-title">Ходи</span>
        <button
          className={`undo-btn ${canUndo ? "enabled" : ""}`}
          onClick={onUndo}
          disabled={!canUndo}
          title="Відмінити хід"
        >
          ↩ Undo
        </button>
      </div>

      <div className="mh-list">
        {moves.length === 0 && (
          <p className="mh-empty">Ще немає ходів</p>
        )}
        {moves.map((m) => (
          <div key={m.moveNumber} className="mh-row">
            <span className="mh-num">{m.moveNumber}.</span>
            <span className="mh-white">{m.white ?? ""}</span>
            <span className="mh-black">{m.black ?? ""}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
