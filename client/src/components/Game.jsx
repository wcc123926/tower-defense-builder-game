import React, { useState, useEffect, useCallback, useRef } from 'react';
import { api } from '../services/api';
import GameBoard from './GameBoard';

const CELL_SIZE = 50;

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

  const monsterIdRef = useRef(0);
  const gameLoopRef = useRef(null);
  const waveSpawnRef = useRef(null);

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

    if (hasTower(row, col)) {
      const tower = towers.find(t => t.row === row && t.col === col);
      setSelectedTower(tower);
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
    showToast('防御塔建造成功！', 'success');
  }, [gameState, isOnPath, hasTower, gold, level.towerCost, level.towerDamage, level.towerRange, level.towerAttackSpeed, towers, showToast]);

  const getDistance = (pos1, pos2) => {
    return Math.sqrt(Math.pow(pos1.row - pos2.row, 2) + Math.pow(pos1.col - pos2.col, 2));
  };

  const spawnMonster = useCallback((monsterConfig, totalInWave, spawnedInWave) => {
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
      pixelX: startPos.col * CELL_SIZE + CELL_SIZE / 2,
      pixelY: startPos.row * CELL_SIZE + CELL_SIZE / 2,
      totalInWave,
      spawnedInWave
    };

    setMonsters(prev => [...prev, monster]);
  }, [level.path]);

  const startWave = useCallback(() => {
    if (currentWave >= level.waves.length) {
      return;
    }

    const wave = level.waves[currentWave];
    let totalMonstersInWave = wave.monsters.reduce((sum, m) => sum + m.count, 0);
    let monstersSpawned = 0;
    let monsterTypeIndex = 0;
    let monstersOfCurrentTypeSpawned = 0;

    setWaveIndicator(`第 ${currentWave + 1} 波来袭！`);
    setTimeout(() => setWaveIndicator(null), 1500);

    const spawnNext = () => {
      if (monsterTypeIndex >= wave.monsters.length) {
        return;
      }

      const monsterConfig = wave.monsters[monsterTypeIndex];
      
      if (monstersOfCurrentTypeSpawned < monsterConfig.count) {
        monstersSpawned++;
        monstersOfCurrentTypeSpawned++;
        spawnMonster(monsterConfig, totalMonstersInWave, monstersSpawned);
        
        waveSpawnRef.current = setTimeout(spawnNext, monsterConfig.interval);
      } else {
        monsterTypeIndex++;
        monstersOfCurrentTypeSpawned = 0;
        if (monsterTypeIndex < wave.monsters.length) {
          const nextConfig = wave.monsters[monsterTypeIndex];
          waveSpawnRef.current = setTimeout(spawnNext, nextConfig.interval);
        }
      }
    };

    spawnNext();
  }, [currentWave, level.waves, spawnMonster]);

  const startGame = useCallback(() => {
    setGameState('playing');
    setGameStartTime(Date.now());
    setCurrentWave(0);
    setTimeout(() => startWave(), 1000);
  }, [startWave]);

  const getRemainingMonsters = useCallback(() => {
    if (currentWave >= level.waves.length) return 0;
    
    const wave = level.waves[currentWave];
    const totalInWave = wave.monsters.reduce((sum, m) => sum + m.count, 0);
    const aliveInWave = monsters.filter(m => m.totalInWave === totalInWave).length;
    
    return aliveInWave;
  }, [currentWave, level.waves, monsters]);

  useEffect(() => {
    if (gameState !== 'playing') return;

    const gameLoop = () => {
      const now = Date.now();

      setMonsters(prevMonsters => {
        let newMonsters = [...prevMonsters];
        let monstersReachedBase = [];
        let monstersKilled = [];

        newMonsters = newMonsters.map(monster => {
          if (monster.health <= 0) return monster;

          const targetPathIndex = monster.pathIndex + 1;
          
          if (targetPathIndex >= level.path.length) {
            monstersReachedBase.push(monster);
            return { ...monster, health: 0 };
          }

          const target = level.path[targetPathIndex];
          const targetPixelX = target.col * CELL_SIZE + CELL_SIZE / 2;
          const targetPixelY = target.row * CELL_SIZE + CELL_SIZE / 2;

          const dx = targetPixelX - monster.pixelX;
          const dy = targetPixelY - monster.pixelY;
          const distance = Math.sqrt(dx * dx + dy * dy);

          const moveSpeed = monster.speed * 2;

          if (distance <= moveSpeed) {
            return {
              ...monster,
              pathIndex: targetPathIndex,
              row: target.row,
              col: target.col,
              pixelX: targetPixelX,
              pixelY: targetPixelY
            };
          }

          const moveX = (dx / distance) * moveSpeed;
          const moveY = (dy / distance) * moveSpeed;

          return {
            ...monster,
            pixelX: monster.pixelX + moveX,
            pixelY: monster.pixelY + moveY
          };
        });

        if (monstersReachedBase.length > 0) {
          setBaseHealth(prev => {
            const damage = monstersReachedBase.length * 10;
            const newHealth = prev - damage;
            if (newHealth <= 0) {
              setGameState('defeat');
            }
            return Math.max(0, newHealth);
          });
        }

        newMonsters = newMonsters.filter(m => m.health > 0);

        return newMonsters;
      });

      setTowers(prevTowers => {
        const newAttackLines = [];

        const updatedTowers = prevTowers.map(tower => {
          if (now - tower.lastAttack < tower.attackSpeed) {
            return tower;
          }

          setMonsters(currentMonsters => {
            const monstersInRange = currentMonsters.filter(monster => {
              if (monster.health <= 0) return false;
              
              const monsterPos = {
                row: monster.pixelY / CELL_SIZE,
                col: monster.pixelX / CELL_SIZE
              };
              const towerPos = {
                row: tower.row + 0.5,
                col: tower.col + 0.5
              };
              
              return getDistance(towerPos, monsterPos) <= tower.range;
            });

            if (monstersInRange.length === 0) return currentMonsters;

            const targetMonster = monstersInRange.reduce((closest, monster) => {
              return monster.pathIndex > closest.pathIndex ? monster : closest;
            });

            newAttackLines.push({
              id: `${tower.id}-${now}`,
              startX: (tower.col + 0.5) * CELL_SIZE,
              startY: (tower.row + 0.5) * CELL_SIZE,
              endX: targetMonster.pixelX,
              endY: targetMonster.pixelY
            });

            return currentMonsters.map(m => {
              if (m.id === targetMonster.id) {
                const newHealth = m.health - tower.damage;
                if (newHealth <= 0) {
                  setGold(prev => prev + m.goldReward);
                  setTotalGoldEarned(prev => prev + m.goldReward);
                  setTotalMonstersKilled(prev => prev + 1);
                }
                return { ...m, health: newHealth };
              }
              return m;
            });
          });

          return {
            ...tower,
            lastAttack: now
          };
        });

        if (newAttackLines.length > 0) {
          setAttackLines(newAttackLines);
          setTimeout(() => setAttackLines([]), 300);
        }

        return updatedTowers;
      });

      gameLoopRef.current = requestAnimationFrame(gameLoop);
    };

    gameLoopRef.current = requestAnimationFrame(gameLoop);

    return () => {
      if (gameLoopRef.current) {
        cancelAnimationFrame(gameLoopRef.current);
      }
    };
  }, [gameState, level.path]);

  useEffect(() => {
    if (gameState !== 'playing') return;

    const aliveMonsters = monsters.filter(m => m.health > 0);
    
    if (aliveMonsters.length === 0 && gameState === 'playing') {
      if (currentWave < level.waves.length - 1) {
        setTimeout(() => {
          setCurrentWave(prev => prev + 1);
        }, 2000);
      } else {
        setGameState('victory');
      }
    }
  }, [monsters, currentWave, level.waves.length, gameState]);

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
