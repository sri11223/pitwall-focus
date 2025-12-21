/**
 * PitWall Focus - AlertCard Component
 * 
 * Displays alerts and AI recommendations with priority styling.
 */
import React from 'react';
import Button from '@atlaskit/button';

function AlertCard({ priority, title, description, action, onAction }) {
  const priorityIcons = {
    high: '🚨',
    medium: '⚠️',
    info: 'ℹ️',
    success: '✅',
  };

  return (
    <div className={`alert-card ${priority}`}>
      <span className="alert-icon">{priorityIcons[priority] || 'ℹ️'}</span>
      <div className="alert-content">
        <h4>{title}</h4>
        <p>{description}</p>
        {action && (
          <Button 
            appearance="subtle" 
            spacing="compact"
            onClick={onAction}
            style={{ marginTop: '8px' }}
          >
            {action}
          </Button>
        )}
      </div>
    </div>
  );
}

export default AlertCard;
