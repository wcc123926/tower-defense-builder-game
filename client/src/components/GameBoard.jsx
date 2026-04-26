import React, { useMemo } from 'react';

function GameBoard({ 
  level, 
  monsters, 
  towers, 
  selectedTower, 
  attackLines,
  onCellClick,
  cellSize 
}) {
  const { cols, rows, grid, path, entry, base } = level;

  const selectedTowerRangeCells = useMemo(() => {
    if (!selectedTower) return new Set();
    
    const cells = new Set();
    const range = selectedTower.range;
    
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const distance = Math.sqrt(
          Math.pow(r - selectedTower.row, 2) + 
          Math.pow(c - selectedTower.col, 2)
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

  return (
    <div className="game-board">
      <div 
        className="grid"
        style={{
          gridTemplateColumns: `repeat(${cols}, ${cellSize}px)`,
          gridTemplateRows: `repeat(${rows}, ${cellSize}px)`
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

      {aliveMonsters.map(monster => (
        <div
          key={monster.id}
          className="monster"
          style={{
            left: monster.pixelX - 15,
            top: monster.pixelY - 15,
            position: 'absolute'
          }}
        >
          <div className={`monster-body ${monster.type}`}>
            <div className="monster-health-bar">
              <div 
                className="monster-health-fill"
                style={{ width: `${(monster.health / monster.maxHealth) * 100}%` }}
              />
            </div>
            {monster.type === 'normal' && '👾'}
            {monster.type === 'fast' && '🦇'}
            {monster.type === 'tank' && '🐙'}
          </div>
        </div>
      ))}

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
              width: length,
              transform: `rotate(${angle}deg)`,
              position: 'absolute'
            }}
          />
        );
      })}

      {selectedTower && (
        <div
          className="range-indicator"
          style={{
            left: (selectedTower.col + 0.5) * cellSize - selectedTower.range * cellSize,
            top: (selectedTower.row + 0.5) * cellSize - selectedTower.range * cellSize,
            width: selectedTower.range * 2 * cellSize,
            height: selectedTower.range * 2 * cellSize
          }}
        />
      )}
    </div>
  );
}

export default GameBoard;
