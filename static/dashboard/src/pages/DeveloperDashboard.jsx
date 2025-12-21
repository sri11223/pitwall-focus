/**
 * PitWall Focus - Developer Dashboard Page
 * 
 * Shows personal race stats, flow metrics, and productivity value.
 */
import React, { useState, useEffect } from 'react';
import { invoke } from '@forge/bridge';
import Spinner from '@atlaskit/spinner';
import Button from '@atlaskit/button';
import Badge from '@atlaskit/badge';

import MetricCard from '../components/MetricCard';
import FlowStatusBanner from '../components/FlowStatusBanner';
import WeeklyChart from '../components/WeeklyChart';
import ContextRestoreCard from '../components/ContextRestoreCard';

function DeveloperDashboard() {
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);

  const loadDashboard = async () => {
    try {
      setLoading(true);
      const result = await invoke('getDeveloperDashboard');
      if (result.success) {
        setData(result.data);
      } else {
        setError(result.error || 'Failed to load dashboard');
      }
    } catch (err) {
      console.error('Dashboard load error:', err);
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDashboard();
    // Refresh every 30 seconds
    const interval = setInterval(loadDashboard, 30000);
    return () => clearInterval(interval);
  }, []);

  if (loading && !data) {
    return (
      <div className="loading-container" style={{ height: '400px' }}>
        <Spinner size="large" />
        <p>Loading your race stats...</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="empty-state">
        <div className="icon">⚠️</div>
        <h3>Unable to load dashboard</h3>
        <p>{error}</p>
        <Button appearance="primary" onClick={loadDashboard}>
          Try Again
        </Button>
      </div>
    );
  }

  const { today, week, records, currentSession, hasSavedContext, savedContext } = data || {};

  return (
    <div className="developer-dashboard slide-in">
      {/* Flow Status Banner */}
      <FlowStatusBanner
        isActive={currentSession?.isActive}
        isInFlow={data?.isInFlow}
        duration={currentSession?.duration || 0}
        status={currentSession?.status}
      />

      {/* Context Restore Card (if available) */}
      {hasSavedContext && (
        <ContextRestoreCard context={savedContext} />
      )}

      {/* Today's Stats */}
      <div className="section-header">
        <span className="icon">🏁</span>
        <h2>Today's Race Stats</h2>
        {loading && <Spinner size="small" />}
      </div>

      <div className="metrics-grid">
        <MetricCard
          label="Qualifying Mode"
          value={today?.flowTimeFormatted || '0m'}
          icon="⏱️"
          highlight={today?.flowTime > 120}
          subtext={`${today?.sessions || 0} sessions today`}
        />
        <MetricCard
          label="Pit Crew Deflections"
          value={today?.blocked || 0}
          icon="🛡️"
          subtext={`${today?.deflectionRate || 0}% blocked`}
        />
        <MetricCard
          label="Recovery Time Saved"
          value={today?.timeSavedFormatted || '0m'}
          icon="⚡"
          highlight
          subtext="23 min per deflection"
        />
        <MetricCard
          label="Lap Value"
          value={`$${today?.dollarValue || 0}`}
          icon="💰"
          highlight
          subtext="Based on $60/hr"
        />
      </div>

      {/* Two Column Layout */}
      <div className="two-column">
        {/* Left: Weekly Trend */}
        <div>
          <div className="section-header">
            <span className="icon">📈</span>
            <h2>This Week's Performance</h2>
          </div>

          <div className="metrics-grid" style={{ gridTemplateColumns: 'repeat(2, 1fr)' }}>
            <MetricCard
              label="Total Flow Time"
              value={week?.flowTimeFormatted || '0m'}
              icon="🏎️"
            />
            <MetricCard
              label="Interruptions Blocked"
              value={week?.blocked || 0}
              icon="🛡️"
            />
            <MetricCard
              label="Time Saved"
              value={week?.timeSavedFormatted || '0m'}
              icon="⏱️"
            />
            <MetricCard
              label="Week Value"
              value={`$${week?.dollarValue || 0}`}
              icon="💰"
              highlight
            />
          </div>

          <WeeklyChart data={week?.trend || []} />
        </div>

        {/* Right: Personal Records & Recent Activity */}
        <div>
          <div className="section-header">
            <span className="icon">🏆</span>
            <h2>Personal Records</h2>
          </div>

          <MetricCard
            label="Personal Best - Longest Lap"
            value={records?.personalBest || '0m'}
            icon="🥇"
            highlight
            className="mb-16"
          />

          <div className="section-header" style={{ marginTop: '24px' }}>
            <span className="icon">📬</span>
            <h2>Recently Deflected</h2>
          </div>

          <div className="notification-list">
            {(data?.recentBlocked || []).length === 0 ? (
              <div className="empty-state" style={{ padding: '24px' }}>
                <div className="icon">🛡️</div>
                <p>No interruptions blocked yet today</p>
              </div>
            ) : (
              data.recentBlocked.map((notif, index) => (
                <div key={notif.id || index} className="notification-item blocked">
                  <span className="notif-icon">🛡️</span>
                  <div className="notif-content">
                    <div className="notif-title">
                      {notif.issueKey && <Badge>{notif.issueKey}</Badge>}
                    </div>
                    <div className="notif-body">{notif.content}</div>
                    <div className="notif-meta">{notif.reason}</div>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* Flow Percentage Progress */}
      <div className="section-header" style={{ marginTop: '24px' }}>
        <span className="icon">📊</span>
        <h2>Flow Time Target</h2>
      </div>

      <div className="metric-card">
        <div className="label">Daily Flow Percentage (Target: 35%)</div>
        <div style={{ 
          height: '24px', 
          background: '#DFE1E6', 
          borderRadius: '12px',
          overflow: 'hidden',
          marginTop: '8px'
        }}>
          <div style={{
            height: '100%',
            width: `${Math.min(today?.flowPercentage || 0, 100)}%`,
            background: (today?.flowPercentage || 0) >= 35 
              ? 'linear-gradient(90deg, #00875A, #00A86B)' 
              : 'linear-gradient(90deg, #FF991F, #FFB800)',
            borderRadius: '12px',
            transition: 'width 0.5s ease'
          }} />
        </div>
        <div className="subtext" style={{ marginTop: '8px' }}>
          {today?.flowPercentage || 0}% of your day in flow state
          {(today?.flowPercentage || 0) >= 35 
            ? ' - 🏆 Target achieved!' 
            : ` - ${35 - (today?.flowPercentage || 0)}% to go`
          }
        </div>
      </div>
    </div>
  );
}

export default DeveloperDashboard;
