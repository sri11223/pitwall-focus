/**
 * PitWall Focus - ContextRestoreCard Component
 * 
 * Shows saved workspace context and allows quick restoration.
 */
import React, { useState } from 'react';
import { invoke } from '@forge/bridge';
import Button from '@atlaskit/button';
import Spinner from '@atlaskit/spinner';

function ContextRestoreCard({ context }) {
  const [loading, setLoading] = useState(false);
  const [restored, setRestored] = useState(false);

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
      // Force parent to refresh
      window.location.reload();
    } catch (error) {
      console.error('Context dismiss error:', error);
    }
  };

  if (restored) {
    return (
      <div className="context-card" style={{ background: '#E3FCEF', borderColor: '#00875A' }}>
        <h3>
          <span>✅</span>
          Context Restored!
        </h3>
        <p>Your workspace has been restored. Recovery time saved: ~21 minutes</p>
      </div>
    );
  }

  return (
    <div className="context-card">
      <h3>
        <span>💾</span>
        Saved Context Available
      </h3>
      <p>
        Your last session was interrupted. Restore your workspace to continue where you left off.
      </p>
      
      {context && (
        <>
          <div className="context-items">
            {context.summary && (
              <span className="context-item">
                📋 {context.summary}
              </span>
            )}
          </div>
          
          <p style={{ fontSize: '13px', color: '#6B778C', margin: '8px 0' }}>
            Reason: {context.reason || 'Urgent interruption'}
          </p>
        </>
      )}

      <div style={{ display: 'flex', gap: '8px', marginTop: '12px' }}>
        <Button 
          appearance="primary" 
          onClick={handleRestore}
          isDisabled={loading}
        >
          {loading ? <Spinner size="small" /> : '🔄 Restore Context'}
        </Button>
        <Button 
          appearance="subtle" 
          onClick={handleDismiss}
          isDisabled={loading}
        >
          Dismiss
        </Button>
      </div>
    </div>
  );
}

export default ContextRestoreCard;
