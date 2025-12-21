/**
 * PitWall Focus - WeeklyChart Component
 * 
 * Simple bar chart showing weekly flow time and blocked notifications.
 */
import React from 'react';

function WeeklyChart({ data = [] }) {
  if (!data || data.length === 0) {
    return (
      <div className="chart-container">
        <div className="empty-state" style={{ height: '100%', display: 'flex', flexDirection: 'column', justifyContent: 'center' }}>
          <div className="icon">📊</div>
          <p>No data available yet</p>
        </div>
      </div>
    );
  }

  // Find max value for scaling
  const maxFlowTime = Math.max(...data.map(d => d.flowTime || 0), 1);
  const maxBlocked = Math.max(...data.map(d => d.blocked || 0), 1);

  // Get day name from date
  const getDayName = (dateStr) => {
    const date = new Date(dateStr);
    return date.toLocaleDateString('en-US', { weekday: 'short' });
  };

  return (
    <div className="chart-container">
      <div style={{ 
        display: 'flex', 
        justifyContent: 'space-between', 
        marginBottom: '12px',
        fontSize: '12px',
        color: '#6B778C'
      }}>
        <span>🏎️ Flow Time (minutes)</span>
        <span>🛡️ Deflections</span>
      </div>

      <div style={{ 
        display: 'flex', 
        gap: '8px', 
        height: '200px', 
        alignItems: 'flex-end',
        paddingBottom: '24px',
        position: 'relative',
      }}>
        {data.map((day, index) => {
          const flowHeight = ((day.flowTime || 0) / maxFlowTime) * 160;
          const blockedHeight = ((day.blocked || 0) / maxBlocked) * 160;

          return (
            <div 
              key={index} 
              style={{ 
                flex: 1, 
                display: 'flex', 
                flexDirection: 'column',
                alignItems: 'center',
                gap: '4px',
              }}
            >
              <div style={{ 
                display: 'flex', 
                gap: '4px', 
                alignItems: 'flex-end',
                height: '160px',
              }}>
                {/* Flow Time Bar */}
                <div
                  style={{
                    width: '20px',
                    height: `${Math.max(flowHeight, 4)}px`,
                    background: 'linear-gradient(180deg, #00875A 0%, #00A86B 100%)',
                    borderRadius: '4px 4px 0 0',
                    transition: 'height 0.3s ease',
                  }}
                  title={`Flow: ${day.flowTime || 0}m`}
                />
                {/* Blocked Bar */}
                <div
                  style={{
                    width: '20px',
                    height: `${Math.max(blockedHeight, 4)}px`,
                    background: 'linear-gradient(180deg, #FF991F 0%, #FFB800 100%)',
                    borderRadius: '4px 4px 0 0',
                    transition: 'height 0.3s ease',
                  }}
                  title={`Blocked: ${day.blocked || 0}`}
                />
              </div>
              <span style={{ 
                fontSize: '11px', 
                color: '#6B778C',
                position: 'absolute',
                bottom: '0',
              }}>
                {getDayName(day.date)}
              </span>
            </div>
          );
        })}
      </div>

      {/* Legend */}
      <div style={{ 
        display: 'flex', 
        justifyContent: 'center', 
        gap: '24px',
        marginTop: '8px',
        fontSize: '12px',
      }}>
        <span style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
          <span style={{ 
            width: '12px', 
            height: '12px', 
            background: '#00875A', 
            borderRadius: '2px' 
          }} />
          Flow Time
        </span>
        <span style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
          <span style={{ 
            width: '12px', 
            height: '12px', 
            background: '#FF991F', 
            borderRadius: '2px' 
          }} />
          Deflections
        </span>
      </div>
    </div>
  );
}

export default WeeklyChart;
