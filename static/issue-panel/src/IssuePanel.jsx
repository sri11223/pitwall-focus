/**
 * PitWall Focus - Jira Issue Panel
 * 
 * Shows flow status directly on Jira issues.
 */
import React, { useState, useEffect } from 'react';
import { invoke, view } from '@forge/bridge';
import Spinner from '@atlaskit/spinner';
import Button from '@atlaskit/button';
import Lozenge from '@atlaskit/lozenge';

const styles = {
  container: {
    padding: '16px',
    fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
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
  footer: {
    marginTop: '12px',
    textAlign: 'center',
    fontSize: '12px',
    color: '#6B778C',
  },
  demoButton: {
    marginTop: '12px',
    padding: '8px 16px',
    background: '#FF991F',
    color: '#172B4D',
    border: 'none',
    borderRadius: '4px',
    cursor: 'pointer',
    fontWeight: 600,
    width: '100%',
  },
  demoBadge: {
    background: '#FF991F',
    color: '#172B4D',
    padding: '2px 8px',
    borderRadius: '4px',
    fontSize: '10px',
    fontWeight: 700,
    marginLeft: '8px',
  },
};

function IssuePanel() {
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [demoMode, setDemoMode] = useState(false);

  const loadStatus = async (demo = false) => {
    try {
      setLoading(true);
      const result = await invoke('getFlowStatus', { demo });
      if (result.success) {
        setData(result.data);
        setDemoMode(demo);
      } else {
        setError(result.error);
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const toggleDemo = () => {
    loadStatus(!demoMode);
  };

  useEffect(() => {
    loadStatus(false);
    const interval = setInterval(() => loadStatus(demoMode), 10000);
    return () => clearInterval(interval);
  }, []);

  // Format lap time
  const formatLapTime = (minutes) => {
    const totalSeconds = Math.floor((minutes || 0) * 60);
    const mins = Math.floor(totalSeconds / 60);
    const secs = totalSeconds % 60;
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  if (loading) {
    return (
      <div style={{ ...styles.container, textAlign: 'center', padding: '32px' }}>
        <Spinner size="medium" />
        <p style={{ marginTop: '8px', color: '#6B778C' }}>Loading...</p>
      </div>
    );
  }

  if (error) {
    return (
      <div style={styles.container}>
        <p style={{ color: '#DE350B' }}>Error: {error}</p>
        <Button appearance="subtle" onClick={loadStatus}>Retry</Button>
      </div>
    );
  }

  const { isInFlow, status, duration, blockedCount, todayFlowFormatted, protection } = data || {};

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
      </div>

      {/* Status Badge */}
      <div style={{ marginTop: '12px', textAlign: 'center' }}>
        {isInFlow ? (
          <Lozenge appearance="success" isBold>
            🟢 TRACK CLEAR - DRS ENABLED
          </Lozenge>
        ) : duration > 0 ? (
          <Lozenge appearance="moved" isBold>
            🟡 {30 - Math.floor(duration)}min to Qualifying
          </Lozenge>
        ) : (
          <Lozenge appearance="default">
            Start working to enter flow
          </Lozenge>
        )}
        {demoMode && <span style={styles.demoBadge}>DEMO</span>}
      </div>

      {/* Demo Button */}
      <button style={styles.demoButton} onClick={toggleDemo}>
        {demoMode ? '🔄 Exit Demo Mode' : '🎬 Try Demo Mode (See Flow State)'}
      </button>

      {/* Footer */}
      <div style={styles.footer}>
        <p>🏆 Every developer deserves a Race Engineer</p>
      </div>
    </div>
  );
}

export default IssuePanel;
