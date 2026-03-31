import { useState } from 'react';
import './Menu.css';

export type GameMode = 'local-2p' | 'vs-ai';
export type TimeControl = 'none' | '5' | '10' | '15';

interface MenuProps {
  onStart: (mode: GameMode, time: TimeControl) => void;
}

export default function Menu({ onStart }: MenuProps) {
  const [mode, setMode] = useState<GameMode>('local-2p');
  const [time, setTime] = useState<TimeControl>('none');
  const [hoveredStart, setHoveredStart] = useState(false);

  return (
    <div className="menu-overlay">
      <div className="menu-card">
        <div className="menu-board-deco">
          {Array.from({ length: 16 }).map((_, i) => (
            <div
              key={i}
              className={`deco-tile ${(Math.floor(i / 4) + (i % 4)) % 2 === 0 ? 'deco-light' : 'deco-dark'}`}
            />
          ))}
        </div>

        <div className="menu-content">
          <div className="menu-logo">
            <span className="logo-icon">♟</span>
            <h1 className="menu-title">Chess</h1>
          </div>

          <div className="menu-section">
            <p className="menu-label">Режим гри</p>
            <div className="menu-options">
              <button
                className={`option-btn ${mode === 'local-2p' ? 'active' : ''}`}
                onClick={() => setMode('local-2p')}
              >
                <span className="option-icon">⚔</span>
                <span className="option-text">
                  <span className="option-title">Два гравці</span>
                  <span className="option-sub">На одному пристрої</span>
                </span>
              </button>
              <button
                className={`option-btn ${mode === 'vs-ai' ? 'active' : ''}`}
                onClick={() => setMode('vs-ai')}
              >
                <span className="option-icon">🤖</span>
                <span className="option-text">
                  <span className="option-title">Проти AI</span>
                  <span className="option-sub">Скоро...</span>
                </span>
              </button>
            </div>
          </div>

          <div className="menu-section">
            <p className="menu-label">Контроль часу</p>
            <div className="time-options">
              {(['none', '5', '10', '15'] as TimeControl[]).map(t => (
                <button
                  key={t}
                  className={`time-btn ${time === t ? 'active' : ''}`}
                  onClick={() => setTime(t)}
                >
                  {t === 'none' ? '∞' : `${t} хв`}
                </button>
              ))}
            </div>
          </div>

          <button
            className={`start-btn ${hoveredStart ? 'hovered' : ''}`}
            onMouseEnter={() => setHoveredStart(true)}
            onMouseLeave={() => setHoveredStart(false)}
            onClick={() => onStart(mode, time)}
            disabled={mode === 'vs-ai'}
          >
            <span className="start-text">Почати гру</span>
            <span className="start-arrow">→</span>
          </button>
        </div>
      </div>
    </div>
  );
}
