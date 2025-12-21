/**
 * PitWall Focus - FlowStatusBanner Component
 * 
 * Shows current flow state with F1 racing terminology.
 */
import React, { useState, useEffect } from 'react';

function FlowStatusBanner({ isActive, isInFlow, duration, status }) {
  const [currentDuration, setCurrentDuration] = useState(duration);

  // Update duration every second when active
  useEffect(() => {
    if (!isActive) {
      setCurrentDuration(duration);
      return;
    }

    setCurrentDuration(duration);
    const interval = setInterval(() => {
      setCurrentDuration(d => d + (1/60)); // Add 1 second in minutes
    }, 1000);

    return () => clearInterval(interval);
  }, [isActive, duration]);

  // Format duration as lap time (MM:SS)
  const formatLapTime = (minutes) => {
    const totalSeconds = Math.floor(minutes * 60);
    const mins = Math.floor(totalSeconds / 60);
    const secs = totalSeconds % 60;
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  // Determine banner state
  let bannerClass = 'flow-status-banner';
  let statusIcon = '🅿️';
  let statusText = 'Pit Lane';
  let statusDesc = 'Start working to begin your qualifying lap';

  if (isActive && isInFlow) {
    bannerClass += ' active';
    statusIcon = '🏎️';
    statusText = 'Qualifying Mode';
    statusDesc = 'Track Clear - DRS Enabled - Notifications deflected';
  } else if (isActive) {
    bannerClass += ' building';
    statusIcon = '🟡';
    statusText = 'Formation Lap';
    statusDesc = `${30 - Math.floor(currentDuration)} minutes until Qualifying Mode`;
  } else {
    bannerClass += ' inactive';
  }

  return (
    <div className={bannerClass}>
      <span className="status-icon">{statusIcon}</span>
      <div className="status-content">
        <h2>{status || statusText}</h2>
        <p>{statusDesc}</p>
      </div>
      {isActive && (
        <div className={`lap-time ${isInFlow ? 'pulsing' : ''}`}>
          {formatLapTime(currentDuration)}
        </div>
      )}
    </div>
  );
}

export default FlowStatusBanner;
