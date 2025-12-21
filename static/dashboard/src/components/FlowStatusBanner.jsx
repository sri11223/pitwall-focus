/**
 * PitWall Focus - FlowStatusBanner Component
 * 
 * Premium flow status banner with animations and real-time timer.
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
    return {
      minutes: mins.toString().padStart(2, '0'),
      seconds: secs.toString().padStart(2, '0'),
    };
  };

  // Determine banner state
  let bannerClass = 'flow-banner fade-in';
  let statusIcon = '🅿️';
  let statusText = 'Pit Lane';
  let statusDesc = 'Start working to begin your qualifying lap';

  if (isActive && isInFlow) {
    bannerClass += ' active';
    statusIcon = '🏎️';
    statusText = 'Qualifying Mode';
    statusDesc = '🟢 Track Clear - DRS Enabled - Notifications deflected';
  } else if (isActive) {
    bannerClass += ' building';
    statusIcon = '🟡';
    statusText = 'Formation Lap';
    const minsRemaining = Math.max(0, 30 - Math.floor(currentDuration));
    statusDesc = `⏳ ${minsRemaining} minutes until Qualifying Mode`;
  } else {
    bannerClass += ' idle';
  }

  const time = formatLapTime(currentDuration);

  return (
    <div className={bannerClass}>
      <div className="flow-banner-content">
        <div className="flow-info">
          <span className="flow-icon">{statusIcon}</span>
          <div>
            <div className="flow-title">{status || statusText}</div>
            <div className="flow-subtitle">{statusDesc}</div>
          </div>
        </div>
        
        {isActive && (
          <div className="flow-timer">
            <div className="flow-timer-label">SESSION TIME</div>
            <div className="flow-timer-value">
              {time.minutes}
              <span className="flow-timer-colon">:</span>
              {time.seconds}
            </div>
          </div>
        )}
      </div>
      
      {isActive && isInFlow && <div className="flow-stripe" />}
    </div>
  );
}

export default FlowStatusBanner;
