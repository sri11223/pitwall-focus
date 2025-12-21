/**
 * PitWall Focus - MetricCard Component
 * 
 * Premium metric card with hover effects and animations.
 */
import React, { useState } from 'react';

function MetricCard({ 
  label, 
  value, 
  icon, 
  subtext, 
  highlight = false,
  warning = false,
  danger = false,
  className = '',
  large = false,
  animationDelay = 0,
}) {
  const [isHovered, setIsHovered] = useState(false);

  const cardClass = [
    'metric-card',
    highlight && 'highlight',
    warning && 'warning',
    danger && 'danger',
    'fade-in',
    className,
  ].filter(Boolean).join(' ');

  return (
    <div 
      className={cardClass}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      style={{
        animationDelay: `${animationDelay}s`,
        transform: isHovered ? 'translateY(-4px)' : 'translateY(0)',
        transition: 'transform 0.2s ease, box-shadow 0.2s ease',
      }}
    >
      {icon && <div className="metric-icon">{icon}</div>}
      <div className="metric-label">{label}</div>
      <div className={`metric-value ${large ? 'large' : ''}`}>
        {value}
      </div>
      {subtext && <div className="metric-subtext">{subtext}</div>}
    </div>
  );
}

export default MetricCard;
