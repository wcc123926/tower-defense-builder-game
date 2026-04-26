import React, { useState, useEffect, useCallback, useRef } from 'react';
import { api } from '../services/api';
import GameBoard from './GameBoard';

const CELL_SIZE = 50;
const GRID_PADDING = 10;

function Game({ level, onBackToMenu }) {
  const [gameState, setGameState] = useState('preparing');
  const [uiState, setUiState] = useState({
    gold: level.initialGold,
    baseHealth: level.baseHealth,
    currentWave: 0,
    totalMonstersKilled: 0,
    totalGoldEarned: 0
  });
  const [monsters, setMonsters] = useState([]);
  const [towers, setTowers] = useState([]);
  const [selectedTower, setSelectedTower] = useState(null);
  const [toast, setToast] = useState(null);
  const [waveIndicator, setWaveIndicator] = useState(null);
  const [attackLines, setAttackLines] = useState([]);
  const [gameOver, setGameOver] = useState(null);

  const gameDataRef = useRef({
    monsters: [],
    towers: [],
    gold: level.initialGold,
    baseHealth: level.baseHealth,
    currentWave: 0,
    totalMonstersKilled: 0,
    totalGoldEarned: 0,
    waveSpawnComplete: false,
    gameState: 'preparing'
  });

  const monsterIdRef = useRef(0);
  const gameLoopRef = useRef(null);
  const waveSpawnRef = useRef(null);
  const gameStartTimeRef = useRef(null);
  const lastFrameTimeRef = useRef(null);

  const showToast = useCallback((message, type = 'info') => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 2000);
  }, []);

  const isOnPath = useCallback((row, col) => {
    return level.path.some(p => p.row === row && p.col === col);
  }, [level.path]);

  const getCellPixelCenter = useCallback((row, col) => {
    return {
      x: GRID_PADDING + col * CELL_SIZE + CELL_SIZE / 2,
      y: GRID_PADDING + row * CELL_SIZE + CELL_SIZE / 2
    };
  }, []);

  const getDistance = (pos1, pos2) => {
    return Math.sqrt(Math.pow(pos1.row - pos2.row, 2) + Math.pow(pos1.col - pos2.col, 2));
  };

  const buildTower = useCallback((row, col) => {
    const data = gameDataRef.current;
    if (data.gameState !== 'playing') return;
    
    if (isOnPath(row, col)) {
      showToast('不能在路径上建造防御塔！', 'error');
      return;
    }

    const existingTower = data.towers.find(t => t.row === row && t.col === col);
    if (existingTower) {
      setSelectedTower(prev => prev?.id === existingTower.id ? null : existingTower);
      return;
    }

    if (data.gold < level.towerCost) {
      showToast(`金币不足！需要 ${level.towerCost} 金币`, 'error');
      return;
    }

    const newTower = {
      id: Date.now(),
      row,
      col,
      damage: level.towerDamage,
      range: level.towerRange,
      attackSpeed: level.towerAttackSpeed,
      lastAttack: 0
    };

    data.towers = [...data.towers, newTower];
    data.gold -= level.towerCost;
    
    setTowers([...data.towers]);
    setUiState(prev => ({ ...prev, gold: data.gold }));
    showToast('防御塔建造成功！', 'success');
  }, [isOnPath, level.towerCost, level.towerDamage, level.towerRange, level.towerAttackSpeed, showToast]);

  const spawnMonster = useCallback((monsterConfig) => {
    const data = gameDataRef.current;
    const startPos = level.path[0];
    const startPixel = getCellPixelCenter(startPos.row, startPos.col);
    
    const monster = {
      id: monsterIdRef.current++,
      type: monsterConfig.type,
      health: monsterConfig.health,
      maxHealth: monsterConfig.health,
      speed: monsterConfig.speed,
      goldReward: monsterConfig.goldReward,
      pathIndex: 0,
      row: startPos.row,
      col: startPos.col,
      pixelX: startPixel.x,
      pixelY: startPixel.y,
      progress: 0
    };

    data.monsters = [...data.monsters, monster];
    setMonsters([...data.monsters]);
  }, [level.path, getCellPixelCenter]);

  const startWave = useCallback(() => {
    const data = gameDataRef.current;
    if (data.currentWave >= level.waves.length) {
      return;
    }

    const wave = level.waves[data.currentWave];
    data.waveSpawnComplete = false;
    
    let monsterTypeIndex = 0;
    let monstersOfCurrentTypeSpawned = 0;

    setWaveIndicator(`第 ${data.currentWave + 1} 波来袭！`);
    setTimeout(() => setWaveIndicator(null), 1500);

    const spawnNext = () => {
      if (monsterTypeIndex >= wave.monsters.length) {
        data.waveSpawnComplete = true;
        return;
      }

      const monsterConfig = wave.monsters[monsterTypeIndex];
      
      if (monstersOfCurrentTypeSpawned < monsterConfig.count) {
        monstersOfCurrentTypeSpawned++;
        spawnMonster(monsterConfig);
        
        waveSpawnRef.current = setTimeout(spawnNext, monsterConfig.interval);
      } else {
        monsterTypeIndex++;
        monstersOfCurrentTypeSpawned = 0;
        if (monsterTypeIndex < wave.monsters.length) {
          const nextConfig = wave.monsters[monsterTypeIndex];
          waveSpawnRef.current = setTimeout(spawnNext, nextConfig.interval);
        } else {
          data.waveSpawnComplete = true;
        }
      }
    };

    spawnNext();
  }, [level.waves, spawnMonster]);

  const startGame = useCallback(() => {
    const data = gameDataRef.current;
    data.gameState = 'playing';
    data.monsters = [];
    data.towers = [];
    data.gold = level.initialGold;
    data.baseHealth = level.baseHealth;
    data.currentWave = 0;
    data.totalMonstersKilled = 0;
    data.totalGoldEarned = 0;
    data.waveSpawnComplete = false;
    
    setGameState('playing');
    setMonsters([]);
    setTowers([]);
    setSelectedTower(null);
    setGameOver(null);
    setUiState({
      gold: level.initialGold,
      baseHealth: level.baseHealth,
      currentWave: 0,
      totalMonstersKilled: 0,
      totalGoldEarned: 0
    });
    
    gameStartTimeRef.current = Date.now();
    lastFrameTimeRef.current = Date.now();
    
    setTimeout(() => startWave(), 1000);
  }, [level.initialGold, level.baseHealth, startWave]);

  const getRemainingMonsters = useCallback(() => {
    return gameDataRef.current.monsters.filter(m => m.health > 0).length;
  }, []);

  const saveGameResult = useCallback(async (won) => {
    try {
      const data = gameDataRef.current;
      const playTime = gameStartTimeRef.current 
        ? Math.floor((Date.now() - gameStartTimeRef.current) / 1000) 
        : 0;
      
      await api.saveResult({
        levelId: level.id,
        levelName: level.name,
        won,
        goldEarned: data.totalGoldEarned,
        wavesCompleted: won ? level.waves.length : data.currentWave + 1,
        totalWaves: level.waves.length,
        monstersKilled: data.totalMonstersKilled,
        playTime
      });
    } catch (error) {
      console.error('Error saving game result:', error);
    }
  }, [level]);

  useEffect(() => {
    if (gameState !== 'playing') return;
    const data = gameDataRef.current;

    const gameLoop = () => {
      if (data.gameState !== 'playing') return;

      const now = Date.now();
      const deltaTime = lastFrameTimeRef.current ? (now - lastFrameTimeRef.current) / 1000 : 0.016;
      lastFrameTimeRef.current = now;

      let stateChanged = false;
      let newAttackLines = [];

      for (let i = 0; i < data.monsters.length; i++) {
        const monster = data.monsters[i];
        if (monster.health <= 0) continue;

        const targetPathIndex = monster.pathIndex + 1;
        
        if (targetPathIndex >= level.path.length) {
          data.baseHealth -= 10;
          monster.health = 0;
          stateChanged = true;
          continue;
        }

        const currentPathPoint = level.path[monster.pathIndex];
        const targetPathPoint = level.path[targetPathIndex];
        
        const startPixel = getCellPixelCenter(currentPathPoint.row, currentPathPoint.col);
        const endPixel = getCellPixelCenter(targetPathPoint.row, targetPathPoint.col);

        const moveAmount = monster.speed * deltaTime * 2;
        monster.progress += moveAmount;

        if (monster.progress >= 1) {
          monster.pathIndex = targetPathIndex;
          monster.progress = 0;
          monster.row = targetPathPoint.row;
          monster.col = targetPathPoint.col;
          monster.pixelX = endPixel.x;
          monster.pixelY = endPixel.y;
        } else {
          monster.row = currentPathPoint.row + (targetPathPoint.row - currentPathPoint.row) * monster.progress;
          monster.col = currentPathPoint.col + (targetPathPoint.col - currentPathPoint.col) * monster.progress;
          monster.pixelX = startPixel.x + (endPixel.x - startPixel.x) * monster.progress;
          monster.pixelY = startPixel.y + (endPixel.y - startPixel.y) * monster.progress;
        }
      }

      data.monsters = data.monsters.filter(m => m.health > 0);

      for (const tower of data.towers) {
        if (now - tower.lastAttack < tower.attackSpeed) continue;

        const aliveMonsters = data.monsters.filter(m => m.health > 0);
        const monstersInRange = aliveMonsters.filter(monster => {
          const monsterPos = {
            row: monster.row,
            col: monster.col
          };
          const towerPos = {
            row: tower.row + 0.5,
            col: tower.col + 0.5
          };
          
          return getDistance(towerPos, monsterPos) <= tower.range;
        });

        if (monstersInRange.length === 0) continue;

        const targetMonster = monstersInRange.reduce((closest, monster) => {
          return monster.pathIndex > closest.pathIndex ? monster : closest;
        });

        const towerPixel = getCellPixelCenter(tower.row, tower.col);
        
        newAttackLines.push({
          id: `${tower.id}-${now}`,
          startX: towerPixel.x,
          startY: towerPixel.y,
          endX: targetMonster.pixelX,
          endY: targetMonster.pixelY
        });

        targetMonster.health -= tower.damage;
        tower.lastAttack = now;

        if (targetMonster.health <= 0) {
          data.gold += targetMonster.goldReward;
          data.totalGoldEarned += targetMonster.goldReward;
          data.totalMonstersKilled++;
          stateChanged = true;
        }
      }

      data.monsters = data.monsters.filter(m => m.health > 0);

      if (data.baseHealth <= 0) {
        data.gameState = 'defeat';
        setGameState('defeat');
        setGameOver('defeat');
        saveGameResult(false);
        if (waveSpawnRef.current) clearTimeout(waveSpawnRef.current);
        return;
      }

      const aliveMonsters = data.monsters.filter(m => m.health > 0);
      if (aliveMonsters.length === 0 && data.waveSpawnComplete) {
        if (data.currentWave < level.waves.length - 1) {
          setTimeout(() => {
            data.currentWave++;
            setUiState(prev => ({ ...prev, currentWave: data.currentWave }));
            startWave();
          }, 2000);
          data.waveSpawnComplete = false;
        } else {
          data.gameState = 'victory';
          setGameState('victory');
          setGameOver('victory');
          saveGameResult(true);
          if (waveSpawnRef.current) clearTimeout(waveSpawnRef.current);
          return;
        }
      }

      setMonsters([...data.monsters]);
      
      if (stateChanged) {
        setUiState({
          gold: data.gold,
          baseHealth: data.baseHealth,
          currentWave: data.currentWave,
          totalMonstersKilled: data.totalMonstersKilled,
          totalGoldEarned: data.totalGoldEarned
        });
      }

      if (newAttackLines.length > 0) {
        setAttackLines(newAttackLines);
        setTimeout(() => setAttackLines([]), 150);
      }

      gameLoopRef.current = requestAnimationFrame(gameLoop);
    };

    gameLoopRef.current = requestAnimationFrame(gameLoop);

    return () => {
      if (gameLoopRef.current) {
        cancelAnimationFrame(gameLoopRef.current);
      }
    };
  }, [gameState, level.path, level.waves.length, getCellPixelCenter, startWave, saveGameResult]);

  const handleCellClick = (row, col) => {
    const data = gameDataRef.current;
    if (data.gameState !== 'playing') return;
    
    const tower = data.towers.find(t => t.row === row && t.col === col);
    if (tower) {
      setSelectedTower(prev => prev?.id === tower.id ? null : tower);
    } else {
      setSelectedTower(null);
      buildTower(row, col);
    }
  };

  return (
    <div className="game">
      <div className="game-header">
        <div className="game-title">{level.name}</div>
        
        <div className="game-stats">
          <div className="stat">
            <span className="stat-label">金币</span>
            <span className="stat-value gold">💰 {uiState.gold}</span>
          </div>
          <div className="stat">
            <span className="stat-label">基地血量</span>
            <span className="stat-value health">❤️ {uiState.baseHealth}</span>
          </div>
          <div className="stat">
            <span className="stat-label">波次</span>
            <span className="stat-value wave">
              {uiState.currentWave + 1} / {level.waves.length}
            </span>
          </div>
          <div className="stat">
            <span className="stat-label">剩余怪物</span>
            <span className="stat-value monsters">👾 {getRemainingMonsters()}</span>
          </div>
        </div>

        <div className="game-controls">
          {gameState === 'preparing' && (
            <button className="btn btn-primary" onClick={startGame}>
              ▶ 开始游戏
            </button>
          )}
          <button className="btn btn-secondary" onClick={onBackToMenu}>
            ← 返回菜单
          </button>
        </div>
      </div>

      <div className="game-board-container">
        <div className="game-panel">
          <h3>防御塔</h3>
          <div className="tower-preview">
            <div className="tower-icon">🗼</div>
            <div className="tower-name">攻击塔</div>
            <div className="tower-cost">💰 {level.towerCost} 金币</div>
          </div>
          <div className="tower-stats">
            <span>伤害: <strong>{level.towerDamage}</strong></span>
            <span>范围: <strong>{level.towerRange}</strong> 格</span>
            <span>攻速: <strong>{1000 / level.towerAttackSpeed}</strong>/秒</span>
          </div>
          <div className="instructions" style={{ marginTop: '20px' }}>
            <h3 style={{ marginBottom: '10px', color: '#00d4ff' }}>操作说明</h3>
            <p>• 点击空白格子建造防御塔</p>
            <p>• 防御塔不能建在路径上</p>
            <p>• 点击防御塔查看攻击范围</p>
            <p>• 消灭怪物获得金币</p>
            <p>• 保护基地，消灭所有波次！</p>
          </div>
        </div>

        <GameBoard
          level={level}
          monsters={monsters}
          towers={towers}
          selectedTower={selectedTower}
          attackLines={attackLines}
          onCellClick={handleCellClick}
          cellSize={CELL_SIZE}
          gridPadding={GRID_PADDING}
        />
      </div>

      {toast && (
        <div className={`toast ${toast.type}`}>
          {toast.message}
        </div>
      )}

      {waveIndicator && (
        <div className="wave-indicator">
          {waveIndicator}
        </div>
      )}

      {gameOver && (
        <div className="game-over-overlay">
          <div className={`game-over-content ${gameOver}`}>
            <h2>{gameOver === 'victory' ? '🎉 胜利！' : '💀 失败！'}</h2>
            <p style={{ color: '#aaa', marginBottom: '10px' }}>
              {gameOver === 'victory' 
                ? '恭喜你成功守护了基地！' 
                : '基地被摧毁了，再试一次吧！'}
            </p>
            <div className="game-over-stats">
              <div className="game-over-stat">
                <span>击杀怪物</span>
                <span>{uiState.totalMonstersKilled}</span>
              </div>
              <div className="game-over-stat">
                <span>获得金币</span>
                <span>💰 {uiState.totalGoldEarned}</span>
              </div>
              <div className="game-over-stat">
                <span>波次</span>
                <span>{gameOver === 'victory' ? level.waves.length : uiState.currentWave + 1}/{level.waves.length}</span>
              </div>
            </div>
            <div className="game-over-buttons">
              <button 
                className="btn btn-primary"
                onClick={() => window.location.reload()}
              >
                🔄 重新开始
              </button>
              <button className="btn btn-secondary" onClick={onBackToMenu}>
                ← 返回菜单
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default Game;
