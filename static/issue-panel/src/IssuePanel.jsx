/**
 * PitWall Focus - Jira Issue Panel
 * 
 * Full-featured flow status panel with:
 * - Real-time flow tracking
 * - Manual flow controls (Start/Stop Focus)
 * - Context save/restore for interruptions
 * - AI classification testing
 * - Notification deflection stats
 */
import React, { useState, useEffect, useCallback } from 'react';
import { invoke, view } from '@forge/bridge';
import Spinner from '@atlaskit/spinner';
import Button from '@atlaskit/button';
import Lozenge from '@atlaskit/lozenge';
import TextField from '@atlaskit/textfield';

const styles = {
  container: {
    padding: '16px',
    fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
    maxWidth: '100%',
  },
  header: {
    display: 'flex',
    alignItems: 'center',
    gap: '8px',
    marginBottom: '16px',
  },
  logo: {
    fontSize: '24px',
  },
  title: {
    margin: 0,
    fontSize: '16px',
    fontWeight: 600,
  },
  statusCard: {
    padding: '16px',
    borderRadius: '8px',
    marginBottom: '12px',
  },
  statusActive: {
    background: 'linear-gradient(135deg, #00875A 0%, #00A86B 100%)',
    color: 'white',
  },
  statusBuilding: {
    background: 'linear-gradient(135deg, #FF991F 0%, #FFB800 100%)',
    color: '#172B4D',
  },
  statusInactive: {
    background: '#F4F5F7',
    color: '#172B4D',
  },
  lapTime: {
    fontSize: '32px',
    fontWeight: 700,
    fontFamily: 'Monaco, Consolas, monospace',
    textAlign: 'center',
    marginTop: '8px',
  },
  statsGrid: {
    display: 'grid',
    gridTemplateColumns: '1fr 1fr',
    gap: '8px',
    marginTop: '12px',
  },
  statCard: {
    background: 'white',
    border: '1px solid #DFE1E6',
    borderRadius: '4px',
    padding: '12px',
    textAlign: 'center',
  },
  statValue: {
    fontSize: '20px',
    fontWeight: 700,
    color: '#172B4D',
  },
  statLabel: {
    fontSize: '11px',
    color: '#6B778C',
    textTransform: 'uppercase',
    marginTop: '4px',
  },
  controlsSection: {
    marginTop: '16px',
    padding: '12px',
    background: '#FAFBFC',
    borderRadius: '8px',
    border: '1px solid #DFE1E6',
  },
  sectionTitle: {
    fontSize: '12px',
    fontWeight: 600,
    color: '#6B778C',
    textTransform: 'uppercase',
    marginBottom: '8px',
  },
  buttonRow: {
    display: 'flex',
    gap: '8px',
    marginTop: '8px',
  },
  contextCard: {
    marginTop: '12px',
    padding: '12px',
    background: '#E3FCEF',
    borderRadius: '8px',
    border: '1px solid #ABF5D1',
  },
  contextCardWarning: {
    marginTop: '12px',
    padding: '12px',
    background: '#FFFAE6',
    borderRadius: '8px',
    border: '1px solid #FFE380',
  },
  aiTestSection: {
    marginTop: '12px',
    padding: '12px',
    background: '#EAE6FF',
    borderRadius: '8px',
    border: '1px solid #C0B6F2',
  },
  aiResult: {
    marginTop: '8px',
    padding: '8px',
    background: 'white',
    borderRadius: '4px',
    fontSize: '12px',
  },
  message: {
    padding: '8px 12px',
    borderRadius: '4px',
    marginTop: '8px',
    fontSize: '13px',
  },
  successMessage: {
    background: '#E3FCEF',
    color: '#006644',
  },
  errorMessage: {
    background: '#FFEBE6',
    color: '#DE350B',
  },
  footer: {
    marginTop: '16px',
    textAlign: 'center',
    fontSize: '12px',
    color: '#6B778C',
  },
};

function IssuePanel() {
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [message, setMessage] = useState(null);
  const [actionLoading, setActionLoading] = useState(false);
  
  // AI Test state
  const [testMessage, setTestMessage] = useState('');
  const [aiResult, setAiResult] = useState(null);
  const [aiLoading, setAiLoading] = useState(false);

  const showMessage = (text, isError = false) => {
    setMessage({ text, isError });
    setTimeout(() => setMessage(null), 4000);
  };

  const loadStatus = useCallback(async () => {
    try {
      setLoading(true);
      const result = await invoke('getFullPanelData');
      if (result.success) {
        setData(result.data);
      } else {
        // Fallback to basic status
        const basicResult = await invoke('getFlowStatus');
        if (basicResult.success) {
          setData(basicResult.data);
        } else {
          setError(result.error || basicResult.error);
        }
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadStatus();
    const interval = setInterval(loadStatus, 30000);
    return () => clearInterval(interval);
  }, [loadStatus]);

  // Flow control handlers
  const handleStartFocus = async () => {
    setActionLoading(true);
    try {
      const result = await invoke('toggleFlow', { action: 'start' });
      if (result.success) {
        showMessage('🚦 Focus mode started! Notifications will be deflected.');
        await loadStatus();
      } else {
        showMessage(result.error || 'Failed to start focus', true);
      }
    } catch (err) {
      showMessage(err.message, true);
    } finally {
      setActionLoading(false);
    }
  };

  const handleStopFocus = async () => {
    setActionLoading(true);
    try {
      const result = await invoke('toggleFlow', { action: 'stop' });
      if (result.success) {
        showMessage('🏁 Focus session ended. Great work!');
        await loadStatus();
      } else {
        showMessage(result.error || 'Failed to stop focus', true);
      }
    } catch (err) {
      showMessage(err.message, true);
    } finally {
      setActionLoading(false);
    }
  };

  // Context handlers
  const handleSaveContext = async () => {
    setActionLoading(true);
    try {
      const result = await invoke('saveContext', { notes: 'Quick save before interruption' });
      if (result.success) {
        showMessage('💾 Context saved! Handle your interruption, then restore.');
        await loadStatus();
      } else {
        showMessage(result.error || 'Failed to save context', true);
      }
    } catch (err) {
      showMessage(err.message, true);
    } finally {
      setActionLoading(false);
    }
  };

  const handleRestoreContext = async () => {
    setActionLoading(true);
    try {
      const result = await invoke('restoreContext');
      if (result.success) {
        showMessage(`🔄 Context restored! Saved ~${result.timeSaved} minutes.`);
        await loadStatus();
      } else {
        showMessage(result.message || 'No context to restore', true);
      }
    } catch (err) {
      showMessage(err.message, true);
    } finally {
      setActionLoading(false);
    }
  };

  // AI Test handler
  const handleTestAI = async () => {
    setAiLoading(true);
    setAiResult(null);
    try {
      const msg = testMessage || 'Production server is down! Users cannot access the system.';
      const result = await invoke('testAIClassification', { testMessage: msg });
      if (result.success) {
        setAiResult(result.classification);
      } else {
        showMessage(result.error || 'AI test failed', true);
      }
    } catch (err) {
      showMessage(err.message, true);
    } finally {
      setAiLoading(false);
    }
  };

  // Format lap time
  const formatLapTime = (minutes) => {
    const totalSeconds = Math.floor((minutes || 0) * 60);
    const mins = Math.floor(totalSeconds / 60);
    const secs = totalSeconds % 60;
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  if (loading && !data) {
    return (
      <div style={{ ...styles.container, textAlign: 'center', padding: '32px' }}>
        <Spinner size="medium" />
        <p style={{ marginTop: '8px', color: '#6B778C' }}>Loading PitWall...</p>
      </div>
    );
  }

  if (error) {
    return (
      <div style={styles.container}>
        <p style={{ color: '#DE350B' }}>Error: {error}</p>
        <Button appearance="primary" onClick={loadStatus}>Retry</Button>
      </div>
    );
  }

  const { isInFlow, status, duration, blockedCount, todayFlowFormatted, protection, hasContext, timeSaved } = data || {};

  // Determine status style
  let statusStyle = styles.statusInactive;
  let statusIcon = '🅿️';
  let statusText = 'Pit Lane';

  if (isInFlow) {
    statusStyle = styles.statusActive;
    statusIcon = '🏎️';
    statusText = 'Qualifying Mode';
  } else if (duration > 0) {
    statusStyle = styles.statusBuilding;
    statusIcon = '🟡';
    statusText = 'Formation Lap';
  }

  return (
    <div style={styles.container}>
      {/* Header */}
      <div style={styles.header}>
        <span style={styles.logo}>🏎️</span>
        <h3 style={styles.title}>PitWall Focus</h3>
        {loading && <Spinner size="small" />}
      </div>

      {/* Message Banner */}
      {message && (
        <div style={{
          ...styles.message,
          ...(message.isError ? styles.errorMessage : styles.successMessage),
        }}>
          {message.text}
        </div>
      )}

      {/* Status Card */}
      <div style={{ ...styles.statusCard, ...statusStyle }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <span style={{ fontSize: '24px' }}>{statusIcon}</span>
          <div>
            <div style={{ fontWeight: 600 }}>{status || statusText}</div>
            <div style={{ fontSize: '12px', opacity: 0.9 }}>{protection || 'Inactive'}</div>
          </div>
        </div>
        {duration > 0 && (
          <div style={styles.lapTime}>
            {formatLapTime(duration)}
          </div>
        )}
      </div>

      {/* Quick Stats */}
      <div style={styles.statsGrid}>
        <div style={styles.statCard}>
          <div style={styles.statValue}>{blockedCount || 0}</div>
          <div style={styles.statLabel}>🛡️ Deflected</div>
        </div>
        <div style={styles.statCard}>
          <div style={styles.statValue}>{todayFlowFormatted || '0m'}</div>
          <div style={styles.statLabel}>⏱️ Today</div>
        </div>
        <div style={styles.statCard}>
          <div style={styles.statValue}>{timeSaved || (blockedCount || 0) * 23}m</div>
          <div style={styles.statLabel}>⚡ Time Saved</div>
        </div>
        <div style={styles.statCard}>
          <div style={styles.statValue}>${Math.round(((timeSaved || (blockedCount || 0) * 23) / 60) * 60)}</div>
          <div style={styles.statLabel}>💰 Value</div>
        </div>
      </div>

      {/* Flow Controls */}
      <div style={styles.controlsSection}>
        <div style={styles.sectionTitle}>🎮 Flow Controls</div>
        <div style={styles.buttonRow}>
          {!isInFlow ? (
            <Button
              appearance="primary"
              onClick={handleStartFocus}
              isLoading={actionLoading}
              shouldFitContainer
            >
              🚦 Start Focus Mode
            </Button>
          ) : (
            <Button
              appearance="warning"
              onClick={handleStopFocus}
              isLoading={actionLoading}
              shouldFitContainer
            >
              🏁 End Focus Session
            </Button>
          )}
        </div>
      </div>

      {/* Context Save/Restore */}
      {hasContext ? (
        <div style={styles.contextCard}>
          <div style={styles.sectionTitle}>💾 Saved Context Available</div>
          <p style={{ fontSize: '13px', margin: '8px 0' }}>
            You have a saved work context. Restore it to pick up where you left off!
          </p>
          <Button
            appearance="primary"
            onClick={handleRestoreContext}
            isLoading={actionLoading}
            shouldFitContainer
          >
            🔄 Restore My Context
          </Button>
        </div>
      ) : (
        <div style={styles.contextCardWarning}>
          <div style={styles.sectionTitle}>🔧 Handle Interruption?</div>
          <p style={{ fontSize: '13px', margin: '8px 0' }}>
            Save your context before handling an interruption. Restore it when you're back.
          </p>
          <Button
            appearance="default"
            onClick={handleSaveContext}
            isLoading={actionLoading}
            shouldFitContainer
          >
            💾 Save My Context
          </Button>
        </div>
      )}

      {/* AI Classification Test */}
      <div style={styles.aiTestSection}>
        <div style={styles.sectionTitle}>🤖 AI Notification Filter Test</div>
        <TextField
          placeholder="Enter a notification message to test..."
          value={testMessage}
          onChange={(e) => setTestMessage(e.target.value)}
        />
        <div style={{ marginTop: '8px' }}>
          <Button
            appearance="default"
            onClick={handleTestAI}
            isLoading={aiLoading}
            shouldFitContainer
          >
            🧪 Test AI Classification
          </Button>
        </div>
        {aiResult && (
          <div style={styles.aiResult}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span style={{ fontWeight: 600 }}>
                {aiResult.isUrgent ? '🚩 RED FLAG - Urgent!' : '🛡️ Deflected - Not Urgent'}
              </span>
              <Lozenge appearance={aiResult.isUrgent ? 'removed' : 'success'}>
                {aiResult.decision}
              </Lozenge>
            </div>
            <div style={{ marginTop: '4px', color: '#6B778C' }}>
              Confidence: {Math.round(aiResult.confidence * 100)}% | Method: {aiResult.method}
            </div>
            <div style={{ marginTop: '4px', fontSize: '11px' }}>
              {aiResult.reason}
            </div>
          </div>
        )}
      </div>

      {/* Status Badge */}
      <div style={{ marginTop: '12px', textAlign: 'center' }}>
        {isInFlow ? (
          <Lozenge appearance="success" isBold>
            🟢 TRACK CLEAR - DRS ENABLED
          </Lozenge>
        ) : duration > 0 ? (
          <Lozenge appearance="moved" isBold>
            🟡 {2 - Math.floor(duration)}min to Qualifying
          </Lozenge>
        ) : (
          <Lozenge appearance="default">
            Click "Start Focus" to begin
          </Lozenge>
        )}
      </div>

      {/* Footer */}
      <div style={styles.footer}>
        <p>🏆 Every developer deserves a Race Engineer</p>
      </div>
    </div>
  );
}

export default IssuePanel;
