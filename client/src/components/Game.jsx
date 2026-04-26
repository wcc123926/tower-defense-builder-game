import React, { useState, useEffect, useCallback, useRef } from 'react';
import { api } from '../services/api';
import GameBoard from './GameBoard';

const CELL_SIZE = 50;
const GRID_PADDING = 10;

function Game({ level, onBackToMenu }) {
  const [gameState, setGameState] = useState('preparing');
  const [gold, setGold] = useState(level.initialGold);
  const [baseHealth, setBaseHealth] = useState(level.baseHealth);
  const [currentWave, setCurrentWave] = useState(0);
  const [monsters, setMonsters] = useState([]);
  const [towers, setTowers] = useState([]);
  const [selectedTower, setSelectedTower] = useState(null);
  const [toast, setToast] = useState(null);
  const [waveIndicator, setWaveIndicator] = useState(null);
  const [attackLines, setAttackLines] = useState([]);
  const [totalMonstersKilled, setTotalMonstersKilled] = useState(0);
  const [totalGoldEarned, setTotalGoldEarned] = useState(0);
  const [gameStartTime, setGameStartTime] = useState(null);
  const [waveSpawnComplete, setWaveSpawnComplete] = useState(false);

  const monsterIdRef = useRef(0);
  const gameLoopRef = useRef(null);
  const waveSpawnRef = useRef(null);
  const lastStateRef = useRef({
    monsters: [],
    towers: [],
    gold: level.initialGold,
    baseHealth: level.baseHealth
  });

  const showToast = useCallback((message, type = 'info') => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 2000);
  }, []);

  const isOnPath = useCallback((row, col) => {
    return level.path.some(p => p.row === row && p.col === col);
  }, [level.path]);

  const hasTower = useCallback((row, col) => {
    return towers.some(t => t.row === row && t.col === col);
  }, [towers]);

  const buildTower = useCallback((row, col) => {
    if (gameState !== 'playing') return;
    
    if (isOnPath(row, col)) {
      showToast('不能在路径上建造防御塔！', 'error');
      return;
    }

    const existingTower = towers.find(t => t.row === row && t.col === col);
    if (existingTower) {
      setSelectedTower(selectedTower?.id === existingTower.id ? null : existingTower);
      return;
    }

    if (gold < level.towerCost) {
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

    setTowers(prev => [...prev, newTower]);
    setGold(prev => prev - level.towerCost);
    lastStateRef.current.towers = [...lastStateRef.current.towers, newTower];
    lastStateRef.current.gold -= level.towerCost;
    showToast('防御塔建造成功！', 'success');
  }, [gameState, isOnPath, towers, selectedTower, gold, level.towerCost, level.towerDamage, level.towerRange, level.towerAttackSpeed, showToast]);

  const getDistance = (pos1, pos2) => {
    return Math.sqrt(Math.pow(pos1.row - pos2.row, 2) + Math.pow(pos1.col - pos2.col, 2));
  };

  const spawnMonster = useCallback((monsterConfig) => {
    const startPos = level.path[0];
    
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
      progress: 0
    };

    setMonsters(prev => {
      const newMonsters = [...prev, monster];
      lastStateRef.current.monsters = newMonsters;
      return newMonsters;
    });
  }, [level.path]);

  const startWave = useCallback(() => {
    if (currentWave >= level.waves.length) {
      return;
    }

    const wave = level.waves[currentWave];
    setWaveSpawnComplete(false);
    
    let totalMonstersInWave = wave.monsters.reduce((sum, m) => sum + m.count, 0);
    let monstersSpawned = 0;
    let monsterTypeIndex = 0;
    let monstersOfCurrentTypeSpawned = 0;

    setWaveIndicator(`第 ${currentWave + 1} 波来袭！`);
    setTimeout(() => setWaveIndicator(null), 1500);

    const spawnNext = () => {
      if (monsterTypeIndex >= wave.monsters.length) {
        setWaveSpawnComplete(true);
        return;
      }

      const monsterConfig = wave.monsters[monsterTypeIndex];
      
      if (monstersOfCurrentTypeSpawned < monsterConfig.count) {
        monstersSpawned++;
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
          setWaveSpawnComplete(true);
        }
      }
    };

    spawnNext();
  }, [currentWave, level.waves, spawnMonster]);

  const startGame = useCallback(() => {
    setGameState('playing');
    setGameStartTime(Date.now());
    setCurrentWave(0);
    lastStateRef.current = {
      monsters: [],
      towers: [],
      gold: level.initialGold,
      baseHealth: level.baseHealth
    };
    setTimeout(() => startWave(), 1000);
  }, [startWave, level.initialGold, level.baseHealth]);

  const getRemainingMonsters = useCallback(() => {
    return monsters.filter(m => m.health > 0).length;
  }, [monsters]);

  useEffect(() => {
    if (gameState !== 'playing') return;

    const gameLoop = () => {
      const now = Date.now();
      let stateChanged = false;
      
      let currentMonsters = [...lastStateRef.current.monsters];
      let currentTowers = [...lastStateRef.current.towers];
      let currentGold = lastStateRef.current.gold;
      let currentBaseHealth = lastStateRef.current.baseHealth;
      let monstersKilledCount = 0;
      let goldEarnedCount = 0;
      let newAttackLines = [];

      currentMonsters = currentMonsters.map(monster => {
        if (monster.health <= 0) return monster;

        const targetPathIndex = monster.pathIndex + 1;
        
        if (targetPathIndex >= level.path.length) {
          currentBaseHealth -= 10;
          stateChanged = true;
          return { ...monster, health: 0 };
        }

        const currentPos = level.path[monster.pathIndex];
        const targetPos = level.path[targetPathIndex];
        
        const newProgress = monster.progress + monster.speed * 0.02;
        
        if (newProgress >= 1) {
          return {
            ...monster,
            pathIndex: targetPathIndex,
            row: targetPos.row,
            col: targetPos.col,
            progress: 0
          };
        }

        const newRow = currentPos.row + (targetPos.row - currentPos.row) * newProgress;
        const newCol = currentPos.col + (targetPos.col - currentPos.col) * newProgress;

        return {
          ...monster,
          row: newRow,
          col: newCol,
          progress: newProgress
        };
      });

      currentTowers = currentTowers.map(tower => {
        if (now - tower.lastAttack < tower.attackSpeed) {
          return tower;
        }

        const aliveMonsters = currentMonsters.filter(m => m.health > 0);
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

        if (monstersInRange.length === 0) return tower;

        const targetMonster = monstersInRange.reduce((closest, monster) => {
          return monster.pathIndex > closest.pathIndex ? monster : closest;
        });

        const towerCenterX = GRID_PADDING + (tower.col + 0.5) * CELL_SIZE;
        const towerCenterY = GRID_PADDING + (tower.row + 0.5) * CELL_SIZE;
        const monsterCenterX = GRID_PADDING + (targetMonster.col + 0.5) * CELL_SIZE;
        const monsterCenterY = GRID_PADDING + (targetMonster.row + 0.5) * CELL_SIZE;

        newAttackLines.push({
          id: `${tower.id}-${now}`,
          startX: towerCenterX,
          startY: towerCenterY,
          endX: monsterCenterX,
          endY: monsterCenterY
        });

        currentMonsters = currentMonsters.map(m => {
          if (m.id === targetMonster.id) {
            const newHealth = m.health - tower.damage;
            if (newHealth <= 0) {
              currentGold += m.goldReward;
              goldEarnedCount += m.goldReward;
              monstersKilledCount++;
              stateChanged = true;
            }
            return { ...m, health: newHealth };
          }
          return m;
        });

        return {
          ...tower,
          lastAttack: now
        };
      });

      currentMonsters = currentMonsters.filter(m => m.health > 0);

      if (currentBaseHealth !== lastStateRef.current.baseHealth) {
        setBaseHealth(currentBaseHealth);
        if (currentBaseHealth <= 0) {
          setGameState('defeat');
        }
      }

      if (currentGold !== lastStateRef.current.gold) {
        setGold(currentGold);
        setTotalGoldEarned(prev => prev + goldEarnedCount);
      }

      if (monstersKilledCount > 0) {
        setTotalMonstersKilled(prev => prev + monstersKilledCount);
      }

      lastStateRef.current = {
        monsters: currentMonsters,
        towers: currentTowers,
        gold: currentGold,
        baseHealth: currentBaseHealth
      };

      if (JSON.stringify(currentMonsters) !== JSON.stringify(monsters)) {
        setMonsters(currentMonsters);
      }

      if (newAttackLines.length > 0) {
        setAttackLines(newAttackLines);
        setTimeout(() => setAttackLines([]), 200);
      }

      gameLoopRef.current = requestAnimationFrame(gameLoop);
    };

    gameLoopRef.current = requestAnimationFrame(gameLoop);

    return () => {
      if (gameLoopRef.current) {
        cancelAnimationFrame(gameLoopRef.current);
      }
    };
  }, [gameState, level.path, monsters]);

  useEffect(() => {
    if (gameState !== 'playing') return;

    const aliveMonsters = monsters.filter(m => m.health > 0);
    
    if (aliveMonsters.length === 0 && waveSpawnComplete) {
      if (currentWave < level.waves.length - 1) {
        setTimeout(() => {
          setCurrentWave(prev => prev + 1);
        }, 2000);
      } else {
        setGameState('victory');
      }
    }
  }, [monsters, currentWave, level.waves.length, gameState, waveSpawnComplete]);

  useEffect(() => {
    if (gameState === 'playing' && currentWave > 0) {
      setTimeout(() => startWave(), 1000);
    }
  }, [currentWave, gameState, startWave]);

  const saveGameResult = useCallback(async (won) => {
    try {
      const playTime = gameStartTime ? Math.floor((Date.now() - gameStartTime) / 1000) : 0;
      
      await api.saveResult({
        levelId: level.id,
        levelName: level.name,
        won,
        goldEarned: totalGoldEarned,
        wavesCompleted: won ? level.waves.length : currentWave + 1,
        totalWaves: level.waves.length,
        monstersKilled: totalMonstersKilled,
        playTime
      });
    } catch (error) {
      console.error('Error saving game result:', error);
    }
  }, [level, totalGoldEarned, totalMonstersKilled, currentWave, gameStartTime]);

  useEffect(() => {
    if (gameState === 'victory' || gameState === 'defeat') {
      saveGameResult(gameState === 'victory');
      if (waveSpawnRef.current) {
        clearTimeout(waveSpawnRef.current);
      }
    }
  }, [gameState, saveGameResult]);

  const handleCellClick = (row, col) => {
    if (gameState !== 'playing') return;
    
    const tower = towers.find(t => t.row === row && t.col === col);
    if (tower) {
      setSelectedTower(selectedTower?.id === tower.id ? null : tower);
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
            <span className="stat-value gold">💰 {gold}</span>
          </div>
          <div className="stat">
            <span className="stat-label">基地血量</span>
            <span className="stat-value health">❤️ {baseHealth}</span>
          </div>
          <div className="stat">
            <span className="stat-label">波次</span>
            <span className="stat-value wave">
              {currentWave + 1} / {level.waves.length}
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

      {(gameState === 'victory' || gameState === 'defeat') && (
        <div className="game-over-overlay">
          <div className={`game-over-content ${gameState}`}>
            <h2>{gameState === 'victory' ? '🎉 胜利！' : '💀 失败！'}</h2>
            <p style={{ color: '#aaa', marginBottom: '10px' }}>
              {gameState === 'victory' 
                ? '恭喜你成功守护了基地！' 
                : '基地被摧毁了，再试一次吧！'}
            </p>
            <div className="game-over-stats">
              <div className="game-over-stat">
                <span>击杀怪物</span>
                <span>{totalMonstersKilled}</span>
              </div>
              <div className="game-over-stat">
                <span>获得金币</span>
                <span>💰 {totalGoldEarned}</span>
              </div>
              <div className="game-over-stat">
                <span>波次</span>
                <span>{gameState === 'victory' ? level.waves.length : currentWave + 1}/{level.waves.length}</span>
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
