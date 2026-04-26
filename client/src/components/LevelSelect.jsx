import React from 'react';

function LevelSelect({ levels, latestResult, onStartGame }) {
  return (
    <div className="level-select">
      <h1>🏰 塔防游戏</h1>
      <p className="subtitle">建造防御塔，保护你的基地！</p>

      {latestResult ? (
        <div className="latest-result">
          <h2>📊 最近游戏记录</h2>
          <div className="result-info">
            <div className="result-item">
              <span>关卡</span>
              <span>{latestResult.levelName}</span>
            </div>
            <div className={`result-item ${latestResult.won ? 'win' : 'lose'}`}>
              <span>结果</span>
              <span>{latestResult.won ? '🎉 胜利' : '💀 失败'}</span>
            </div>
            <div className="result-item">
              <span>击杀怪物</span>
              <span>{latestResult.monstersKilled}</span>
            </div>
            <div className="result-item">
              <span>获得金币</span>
              <span>💰 {latestResult.goldEarned}</span>
            </div>
            <div className="result-item">
              <span>波次</span>
              <span>{latestResult.wavesCompleted}/{latestResult.totalWaves || '?'}</span>
            </div>
          </div>
        </div>
      ) : (
        <div className="latest-result">
          <h2>📊 最近游戏记录</h2>
          <p className="no-result">暂无游戏记录，开始你的第一场游戏吧！</p>
        </div>
      )}

      <h2 style={{ marginBottom: '20px', color: '#fff' }}>选择关卡</h2>
      <div className="levels-grid">
        {levels.map((level) => (
          <div
            key={level.id}
            className="level-card"
            onClick={() => onStartGame(level)}
          >
            <h3>{level.name}</h3>
            <div className="level-stats">
              <span>
                <strong>{level.waves.length}</strong> 波次
              </span>
              <span>
                💰 <strong>{level.initialGold}</strong> 初始金币
              </span>
              <span>
                ❤️ <strong>{level.baseHealth}</strong> 基地血量
              </span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export default LevelSelect;
