/**
 * PitWall Focus - MetricCard Component
 * 
 * Displays a single metric with icon, value, and optional subtext.
 */
import React from 'react';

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
}) {
  const cardClass = [
    'metric-card',
    highlight && 'highlight',
    warning && 'warning',
    danger && 'danger',
    className,
  ].filter(Boolean).join(' ');

  return (
    <div className={cardClass}>
      <div className="label">
        {icon && <span style={{ marginRight: '6px' }}>{icon}</span>}
        {label}
      </div>
      <div className={`value ${large ? 'large' : ''}`}>
        {value}
      </div>
      {subtext && <div className="subtext">{subtext}</div>}
    </div>
  );
}

export default MetricCard;
