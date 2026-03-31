import { useState } from 'react';
import './App.css';
import Menu, { GameMode, TimeControl } from './components/Menu/Menu';
import Referee from './components/Referee/Referee';

type AppState = 'menu' | 'game';

function App() {
  const [appState, setAppState] = useState<AppState>('menu');
  const [gameMode, setGameMode] = useState<GameMode>('local-2p');
  const [timeControl, setTimeControl] = useState<TimeControl>('none');

  function handleStart(mode: GameMode, time: TimeControl) {
    setGameMode(mode);
    setTimeControl(time);
    setAppState('game');
  }

  function handleBackToMenu() {
    setAppState('menu');
  }

  if (appState === 'menu') {
    return <Menu onStart={handleStart} />;
  }

  return (
    <div id="app">
      <Referee
        gameMode={gameMode}
        timeControl={timeControl}
        onBackToMenu={handleBackToMenu}
      />
    </div>
  );
}

export default App;
