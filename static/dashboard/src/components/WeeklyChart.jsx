/**
 * PitWall Focus - WeeklyChart Component
 * 
 * Premium animated bar chart showing weekly performance.
 */
import React, { useState } from 'react';

function WeeklyChart({ data = [] }) {
  const [hoveredBar, setHoveredBar] = useState(null);
  
  if (!data || data.length === 0) {
    return (
      <div className="chart-container">
        <div className="empty-state" style={{ 
          height: '200px', 
          display: 'flex', 
          flexDirection: 'column', 
          justifyContent: 'center',
          alignItems: 'center',
        }}>
          <div className="icon" style={{ fontSize: '32px', marginBottom: '12px' }}>📊</div>
          <p style={{ margin: 0, fontSize: '13px', color: 'var(--color-text-subtle)' }}>
            Start a focus session to see your weekly stats
          </p>
        </div>
      </div>
    );
  }

  // Find max values for scaling
  const maxFlowTime = Math.max(...data.map(d => d.flowTime || 0), 1);
  const maxBlocked = Math.max(...data.map(d => d.blocked || 0), 1);

  // Get day name from date
  const getDayName = (dateStr) => {
    const date = new Date(dateStr);
    const today = new Date();
    const yesterday = new Date(today);
    yesterday.setDate(yesterday.getDate() - 1);
    
    if (date.toDateString() === today.toDateString()) return 'Today';
    if (date.toDateString() === yesterday.toDateString()) return 'Yesterday';
    return date.toLocaleDateString('en-US', { weekday: 'short' });
  };

  return (
    <div className="chart-container fade-in">
      <div className="chart-header">
        <span className="chart-title">Weekly Performance</span>
        <div className="chart-legend">
          <div className="legend-item">
            <div className="legend-dot" style={{ background: 'var(--color-success-bold)' }} />
            <span>Flow Time (min)</span>
          </div>
          <div className="legend-item">
            <div className="legend-dot" style={{ background: 'var(--color-brand)' }} />
            <span>Deflections</span>
          </div>
        </div>
      </div>

      <div style={{ 
        display: 'flex', 
        gap: '12px', 
        height: '180px', 
        alignItems: 'flex-end',
        paddingTop: '20px',
        position: 'relative',
      }}>
        {/* Y-axis guides */}
        <div style={{
          position: 'absolute',
          top: '20px',
          left: 0,
          right: 0,
          bottom: '32px',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          pointerEvents: 'none',
        }}>
          {[0, 1, 2].map(i => (
            <div 
              key={i}
              style={{
                borderBottom: '1px dashed var(--color-border)',
                opacity: 0.5,
              }}
            />
          ))}
        </div>
        
        {data.map((day, index) => {
          const flowHeight = ((day.flowTime || 0) / maxFlowTime) * 130;
          const blockedHeight = ((day.blocked || 0) / maxBlocked) * 130;
          const isHovered = hoveredBar === index;

          return (
            <div 
              key={index} 
              style={{ 
                flex: 1, 
                display: 'flex', 
                flexDirection: 'column',
                alignItems: 'center',
                gap: '8px',
                position: 'relative',
                cursor: 'pointer',
              }}
              onMouseEnter={() => setHoveredBar(index)}
              onMouseLeave={() => setHoveredBar(null)}
            >
              {/* Tooltip */}
              {isHovered && (
                <div style={{
                  position: 'absolute',
                  bottom: '100%',
                  left: '50%',
                  transform: 'translateX(-50%)',
                  background: 'var(--color-text)',
                  color: 'white',
                  padding: '8px 12px',
                  borderRadius: 'var(--radius-md)',
                  fontSize: '11px',
                  whiteSpace: 'nowrap',
                  zIndex: 10,
                  boxShadow: 'var(--shadow-lg)',
                  animation: 'scaleIn 0.15s ease',
                }}>
                  <div style={{ fontWeight: 700, marginBottom: '4px' }}>{getDayName(day.date)}</div>
                  <div>🏎️ {day.flowTime || 0}m flow time</div>
                  <div>🛡️ {day.blocked || 0} deflections</div>
                  <div style={{
                    position: 'absolute',
                    bottom: '-6px',
                    left: '50%',
                    transform: 'translateX(-50%)',
                    borderLeft: '6px solid transparent',
                    borderRight: '6px solid transparent',
                    borderTop: '6px solid var(--color-text)',
                  }} />
                </div>
              )}
              
              {/* Bars container */}
              <div style={{ 
                display: 'flex', 
                gap: '3px', 
                alignItems: 'flex-end',
                height: '130px',
              }}>
                {/* Flow Time Bar */}
                <div
                  style={{
                    width: '18px',
                    height: `${Math.max(flowHeight, 4)}px`,
                    background: isHovered 
                      ? 'linear-gradient(180deg, #1F845A 0%, #36B37E 100%)'
                      : 'linear-gradient(180deg, var(--color-success-bold) 0%, var(--color-success) 100%)',
                    borderRadius: '4px 4px 2px 2px',
                    transition: 'height 0.5s cubic-bezier(0.4, 0, 0.2, 1), transform 0.2s ease',
                    transform: isHovered ? 'scaleY(1.02)' : 'scaleY(1)',
                    transformOrigin: 'bottom',
                    boxShadow: isHovered ? '0 -4px 8px rgba(31, 132, 90, 0.3)' : 'none',
                  }}
                />
                {/* Blocked Bar */}
                <div
                  style={{
                    width: '18px',
                    height: `${Math.max(blockedHeight, 4)}px`,
                    background: isHovered
                      ? 'linear-gradient(180deg, #0065FF 0%, #4C9AFF 100%)'
                      : 'linear-gradient(180deg, var(--color-brand) 0%, #4C9AFF 100%)',
                    borderRadius: '4px 4px 2px 2px',
                    transition: 'height 0.5s cubic-bezier(0.4, 0, 0.2, 1), transform 0.2s ease',
                    transform: isHovered ? 'scaleY(1.02)' : 'scaleY(1)',
                    transformOrigin: 'bottom',
                    boxShadow: isHovered ? '0 -4px 8px rgba(0, 82, 204, 0.3)' : 'none',
                  }}
                />
              </div>
              
              {/* Day label */}
              <span style={{ 
                fontSize: '11px', 
                fontWeight: isHovered ? 600 : 500,
                color: isHovered ? 'var(--color-text)' : 'var(--color-text-subtlest)',
                transition: 'color 0.2s ease',
              }}>
                {getDayName(day.date)}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export default WeeklyChart;
