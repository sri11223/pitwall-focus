/**
 * PitWall Focus - Leaderboard Component
 * 
 * Shows team flow time rankings with podium styling.
 */
import React from 'react';

function Leaderboard({ entries = [] }) {
  if (!entries || entries.length === 0) {
    return (
      <div className="leaderboard">
        <div className="leaderboard-header">
          🏆 Team Flow Champions
        </div>
        <div className="empty-state" style={{ padding: '24px' }}>
          <div className="icon">🏁</div>
          <p>No team data yet. Start racing!</p>
        </div>
      </div>
    );
  }

  const getRankClass = (rank) => {
    if (rank === 1) return 'gold';
    if (rank === 2) return 'silver';
    if (rank === 3) return 'bronze';
    return '';
  };

  const getRankEmoji = (rank) => {
    if (rank === 1) return '🥇';
    if (rank === 2) return '🥈';
    if (rank === 3) return '🥉';
    return rank;
  };

  return (
    <div className="leaderboard">
      <div className="leaderboard-header">
        🏆 Team Flow Champions
      </div>
      {entries.map((entry, index) => {
        // Never show raw user IDs - check if it looks like an ID
        const isUserId = (str) => str && (str.includes(':') || str.length > 20);
        const displayName = (entry.name && !isUserId(entry.name)) 
          ? entry.name 
          : (entry.userName && !isUserId(entry.userName))
            ? entry.userName
            : `Racer #${entry.rank}`;
        
        return (
        <div key={entry.userId || index} className="leaderboard-item">
          <div className={`rank ${getRankClass(entry.rank)}`}>
            {getRankEmoji(entry.rank)}
          </div>
          <div className="user-info">
            <div className="user-name">
              {displayName}
            </div>
            <div className="user-stats">
              {entry.blocked || 0} deflections • {entry.flowPercentage || 0}% flow
            </div>
          </div>
          <div className="flow-time">
            {entry.flowTimeFormatted || `${entry.flowTime || 0}m`}
          </div>
        </div>
        );
      })}
    </div>
  );
}

export default Leaderboard;
