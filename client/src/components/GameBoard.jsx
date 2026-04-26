import React, { useMemo } from 'react';

function GameBoard({ 
  level, 
  monsters, 
  towers, 
  selectedTower, 
  attackLines,
  onCellClick,
  cellSize,
  gridPadding 
}) {
  const { cols, rows, grid, path, entry, base } = level;

  const selectedTowerRangeCells = useMemo(() => {
    if (!selectedTower) return new Set();
    
    const cells = new Set();
    const range = selectedTower.range;
    
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const towerCenter = {
          row: selectedTower.row + 0.5,
          col: selectedTower.col + 0.5
        };
        const cellCenter = {
          row: r + 0.5,
          col: c + 0.5
        };
        const distance = Math.sqrt(
          Math.pow(towerCenter.row - cellCenter.row, 2) + 
          Math.pow(towerCenter.col - cellCenter.col, 2)
        );
        if (distance <= range) {
          cells.add(`${r}-${c}`);
        }
      }
    }
    
    return cells;
  }, [selectedTower, rows, cols]);

  const getCellType = (row, col) => {
    if (entry && entry.row === row && entry.col === col) {
      return 'entry';
    }
    if (base && base.row === row && base.col === col) {
      return 'base';
    }
    
    const isPath = path.some(p => p.row === row && p.col === col);
    if (isPath) {
      return 'path';
    }
    
    return 'empty';
  };

  const getTowerAt = (row, col) => {
    return towers.find(t => t.row === row && t.col === col);
  };

  const aliveMonsters = monsters.filter(m => m.health > 0);

  const getMonsterPixelPosition = (monster) => {
    return {
      x: gridPadding + (monster.col + 0.5) * cellSize,
      y: gridPadding + (monster.row + 0.5) * cellSize
    };
  };

  return (
    <div className="game-board" style={{ position: 'relative' }}>
      <div 
        className="grid"
        style={{
          gridTemplateColumns: `repeat(${cols}, ${cellSize}px)`,
          gridTemplateRows: `repeat(${rows}, ${cellSize}px)`,
          padding: gridPadding,
          position: 'relative'
        }}
      >
        {grid.map((row, rowIndex) =>
          row.map((cell, colIndex) => {
            const cellType = getCellType(rowIndex, colIndex);
            const tower = getTowerAt(rowIndex, colIndex);
            const isInRange = selectedTowerRangeCells.has(`${rowIndex}-${colIndex}`);
            
            return (
              <div
                key={`${rowIndex}-${colIndex}`}
                className={`cell ${cellType} ${tower ? 'has-tower' : ''} ${isInRange ? 'in-range' : ''}`}
                onClick={() => onCellClick(rowIndex, colIndex)}
              >
                {cellType === 'entry' && '🚪'}
                {cellType === 'base' && '🏰'}
                {tower && (
                  <div className={`tower ${selectedTower?.id === tower.id ? 'selected' : ''}`} />
                )}
              </div>
            );
          })
        )}
      </div>

      {aliveMonsters.map(monster => {
        const pos = getMonsterPixelPosition(monster);
        const healthPercent = Math.max(0, (monster.health / monster.maxHealth) * 100);
        
        return (
          <div
            key={monster.id}
            className="monster"
            style={{
              left: pos.x - 15,
              top: pos.y - 15,
              position: 'absolute',
              zIndex: 100
            }}
          >
            <div className={`monster-body ${monster.type}`}>
              <div className="monster-health-bar">
                <div 
                  className="monster-health-fill"
                  style={{ 
                    width: `${healthPercent}%`,
                    backgroundColor: healthPercent > 60 ? '#00ff88' : healthPercent > 30 ? '#ffd700' : '#ff4757'
                  }}
                />
              </div>
              {monster.type === 'normal' && '👾'}
              {monster.type === 'fast' && '🦇'}
              {monster.type === 'tank' && '🐙'}
            </div>
          </div>
        );
      })}

      {attackLines.map(line => {
        const dx = line.endX - line.startX;
        const dy = line.endY - line.startY;
        const length = Math.sqrt(dx * dx + dy * dy);
        const angle = Math.atan2(dy, dx) * (180 / Math.PI);
        
        return (
          <div
            key={line.id}
            className="attack-line"
            style={{
              left: line.startX,
              top: line.startY,
              width: Math.max(length, 1),
              transform: `rotate(${angle}deg)`,
              position: 'absolute',
              zIndex: 90,
              height: '3px',
              background: 'linear-gradient(90deg, #ffd700, #ff6b6b)',
              boxShadow: '0 0 10px #ffd700'
            }}
          />
        );
      })}

      {selectedTower && (
        <div
          className="range-indicator"
          style={{
            left: gridPadding + (selectedTower.col + 0.5) * cellSize - selectedTower.range * cellSize,
            top: gridPadding + (selectedTower.row + 0.5) * cellSize - selectedTower.range * cellSize,
            width: selectedTower.range * 2 * cellSize,
            height: selectedTower.range * 2 * cellSize,
            zIndex: 10,
            border: '2px dashed rgba(255, 215, 0, 0.6)',
            backgroundColor: 'rgba(255, 215, 0, 0.1)',
            borderRadius: '50%'
          }}
        />
      )}
    </div>
  );
}

export default GameBoard;
