/**
 * PitWall Focus - ContextRestoreCard Component
 * 
 * Premium context restore card with smooth animations.
 */
import React, { useState } from 'react';
import { invoke } from '@forge/bridge';

function ContextRestoreCard({ context }) {
  const [loading, setLoading] = useState(false);
  const [restored, setRestored] = useState(false);
  const [isHovered, setIsHovered] = useState(false);

  const handleRestore = async () => {
    setLoading(true);
    try {
      const result = await invoke('restoreContext', {});
      if (result.success) {
        setRestored(true);
        // Open restore URLs in new tabs
        if (result.restoreUrls) {
          result.restoreUrls.forEach(item => {
            if (item.url) {
              window.open(item.url, '_blank');
            }
          });
        }
      }
    } catch (error) {
      console.error('Context restore error:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleDismiss = async () => {
    try {
      await invoke('clearContext', {});
      window.location.reload();
    } catch (error) {
      console.error('Context dismiss error:', error);
    }
  };

  if (restored) {
    return (
      <div 
        className="context-card fade-in"
        style={{
          background: 'linear-gradient(135deg, #DCFFF1 0%, rgba(220, 255, 241, 0.5) 100%)',
          borderColor: '#1F845A',
        }}
      >
        <div className="context-header">
          <span className="context-icon">✅</span>
          <span className="context-title" style={{ color: '#216E4E' }}>
            Context Restored Successfully!
          </span>
        </div>
        <p className="context-description" style={{ color: '#216E4E' }}>
          Your workspace has been restored. Estimated recovery time saved: <strong>~21 minutes</strong>
        </p>
      </div>
    );
  }

  return (
    <div 
      className="context-card scale-in"
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      style={{
        transform: isHovered ? 'translateY(-2px)' : 'translateY(0)',
        boxShadow: isHovered 
          ? '0 8px 24px rgba(0, 82, 204, 0.15)' 
          : '0 1px 3px rgba(9, 30, 66, 0.08)',
        transition: 'transform 0.2s ease, box-shadow 0.2s ease',
      }}
    >
      <div className="context-header">
        <span className="context-icon">💾</span>
        <span className="context-title">Saved Context Available</span>
      </div>
      
      <p className="context-description">
        Your last session was interrupted. Restore your workspace to continue where you left off.
      </p>
      
      {context && (
        <>
          <div className="context-meta">
            <span>📋</span>
            <span>{context.summary || `${context.issueKeys?.length || 0} tickets, ${context.confluencePages?.length || 0} pages`}</span>
          </div>
          
          {context.reason && (
            <p style={{ 
              fontSize: '12px', 
              color: 'var(--color-text-subtlest)', 
              margin: '0 0 var(--space-lg) 0',
              fontStyle: 'italic',
            }}>
              Reason: {context.reason}
            </p>
          )}
        </>
      )}

      <div className="context-actions">
        <button 
          className="btn btn-primary"
          onClick={handleRestore}
          disabled={loading}
          style={{ flex: 1 }}
        >
          {loading ? (
            <span style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <span style={{ animation: 'pulse 1s infinite' }}>⏳</span>
              Restoring...
            </span>
          ) : (
            <>
              <span>🔄</span>
              Restore Context
            </>
          )}
        </button>
        <button 
          className="btn btn-subtle"
          onClick={handleDismiss}
          disabled={loading}
        >
          Dismiss
        </button>
      </div>
    </div>
  );
}

export default ContextRestoreCard;
