import { useEffect, useRef } from "react";
import "./ChessClock.css";

interface Props {
  whiteTime: number;
  blackTime: number;
  isWhiteTurn: boolean;
  isRunning: boolean;
  isFlipped: boolean;
  onTimeout: (team: "white" | "black") => void;
  onTick: (team: "white" | "black") => void;
}

function formatTime(seconds: number): string {
  if (seconds <= 0) return "0:00";
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${m}:${s.toString().padStart(2, "0")}`;
}

function getDangerLevel(seconds: number, initialSeconds: number): "normal" | "low" | "critical" {
  if (seconds <= 10) return "critical";
  if (seconds / initialSeconds < 0.2) return "low";
  return "normal";
}

export default function ChessClock({
  whiteTime, blackTime, isWhiteTurn, isRunning, isFlipped, onTimeout, onTick,
}: Props) {
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const initialRef = useRef(whiteTime); // store initial time on mount

  useEffect(() => {
    if (!isRunning) {
      if (intervalRef.current) clearInterval(intervalRef.current);
      return;
    }
    intervalRef.current = setInterval(() => {
      const team = isWhiteTurn ? "white" : "black";
      const current = isWhiteTurn ? whiteTime : blackTime;
      if (current <= 1) {
        clearInterval(intervalRef.current!);
        onTimeout(team);
      } else {
        onTick(team);
      }
    }, 1000);

    return () => { if (intervalRef.current) clearInterval(intervalRef.current); };
  }, [isRunning, isWhiteTurn, whiteTime, blackTime]);

  const init = initialRef.current;
  const whiteLevel = getDangerLevel(whiteTime, init);
  const blackLevel = getDangerLevel(blackTime, init);
  const whiteActive = isWhiteTurn && isRunning;
  const blackActive = !isWhiteTurn && isRunning;

  const topTeam    = isFlipped ? "white" : "black";
  const bottomTeam = isFlipped ? "black" : "white";
  const topTime    = topTeam === "white" ? whiteTime : blackTime;
  const bottomTime = bottomTeam === "white" ? whiteTime : blackTime;
  const topActive  = topTeam === "white" ? whiteActive : blackActive;
  const botActive  = bottomTeam === "white" ? whiteActive : blackActive;
  const topLevel   = topTeam === "white" ? whiteLevel : blackLevel;
  const botLevel   = bottomTeam === "white" ? whiteLevel : blackLevel;

  return (
    <div className="chess-clock">
      <div className={`clock-face ${topActive ? "active" : ""} ${topLevel}`}>
        <span className="clock-label">{topTeam === "white" ? "♙ Білі" : "♟ Чорні"}</span>
        <span className="clock-time">{formatTime(topTime)}</span>
        {topLevel === "critical" && topActive && <span className="clock-pulse" />}
      </div>

      <div className="clock-divider">
        <span className="clock-turn-dot"
          style={{
            background: isWhiteTurn ? "#ebecd0" : "#333",
            border: `2px solid ${isWhiteTurn ? "#aaa" : "#555"}`
          }}
        />
      </div>

      <div className={`clock-face ${botActive ? "active" : ""} ${botLevel}`}>
        <span className="clock-label">{bottomTeam === "white" ? "♙ Білі" : "♟ Чорні"}</span>
        <span className="clock-time">{formatTime(bottomTime)}</span>
        {botLevel === "critical" && botActive && <span className="clock-pulse" />}
      </div>
    </div>
  );
}
