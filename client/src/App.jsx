import React, { useState, useEffect } from 'react';
import { api } from './services/api';
import LevelSelect from './components/LevelSelect';
import Game from './components/Game';
import './App.css';

function App() {
  const [gameState, setGameState] = useState('menu');
  const [selectedLevel, setSelectedLevel] = useState(null);
  const [levels, setLevels] = useState([]);
  const [latestResult, setLatestResult] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const loadData = async () => {
      try {
        const [levelsData, resultData] = await Promise.all([
          api.getLevels(),
          api.getLatestResult()
        ]);
        setLevels(levelsData);
        setLatestResult(resultData);
      } catch (error) {
        console.error('Error loading data:', error);
      } finally {
        setLoading(false);
      }
    };

    loadData();
  }, []);

  const handleStartGame = (level) => {
    setSelectedLevel(level);
    setGameState('playing');
  };

  const handleBackToMenu = async () => {
    const result = await api.getLatestResult();
    setLatestResult(result);
    setGameState('menu');
    setSelectedLevel(null);
  };

  if (loading) {
    return (
      <div className="loading-container">
        <div className="loading-spinner"></div>
        <p>加载中...</p>
      </div>
    );
  }

  return (
    <div className="app">
      {gameState === 'menu' && (
        <LevelSelect
          levels={levels}
          latestResult={latestResult}
          onStartGame={handleStartGame}
        />
      )}
      {gameState === 'playing' && selectedLevel && (
        <Game
          level={selectedLevel}
          onBackToMenu={handleBackToMenu}
        />
      )}
    </div>
  );
}

export default App;
