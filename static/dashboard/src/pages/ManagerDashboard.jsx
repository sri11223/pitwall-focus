/**
 * PitWall Focus - Manager Dashboard Page
 * 
 * Team analytics, leaderboard, and AI recommendations.
 */
import React, { useState, useEffect } from 'react';
import { invoke } from '@forge/bridge';
import Spinner from '@atlaskit/spinner';
import Button from '@atlaskit/button';

import MetricCard from '../components/MetricCard';
import Leaderboard from '../components/Leaderboard';
import AlertCard from '../components/AlertCard';
import WeeklyChart from '../components/WeeklyChart';

function ManagerDashboard() {
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);

  const loadDashboard = async () => {
    try {
      setLoading(true);
      const result = await invoke('getManagerDashboard');
      if (result.success) {
        setData(result.data);
      } else {
        setError(result.error || 'Failed to load dashboard');
      }
    } catch (err) {
      console.error('Manager dashboard load error:', err);
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDashboard();
    const interval = setInterval(loadDashboard, 60000); // Refresh every minute
    return () => clearInterval(interval);
  }, []);

  if (loading && !data) {
    return (
      <div className="loading-container" style={{ height: '400px' }}>
        <Spinner size="large" />
        <p>Loading team analytics...</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="empty-state">
        <div className="icon">⚠️</div>
        <h3>Unable to load team dashboard</h3>
        <p>{error}</p>
        <Button appearance="primary" onClick={loadDashboard}>
          Try Again
        </Button>
      </div>
    );
  }

  const { today, leaderboard, alerts, recommendations, weeklyTrend, weeklyROI, teamSize } = data || {};

  return (
    <div className="manager-dashboard slide-in">
      {/* Team Overview */}
      <div className="section-header">
        <span className="icon">📊</span>
        <h2>Team Pit Wall - Today's Overview</h2>
        <span style={{ marginLeft: 'auto', color: '#6B778C', fontSize: '14px' }}>
          {teamSize || 0} team members
        </span>
        {loading && <Spinner size="small" />}
      </div>

      <div className="metrics-grid">
        <MetricCard
          label="Team Flow Time"
          value={today?.totalFlowTimeFormatted || '0m'}
          icon="🏎️"
          highlight
          subtext={`Avg: ${today?.avgFlowTime || 0}m per person`}
        />
        <MetricCard
          label="Total Deflections"
          value={today?.totalBlocked || 0}
          icon="🛡️"
          subtext="Interruptions blocked"
        />
        <MetricCard
          label="Team Time Saved"
          value={today?.totalTimeSavedFormatted || '0m'}
          icon="⚡"
          subtext="Recovery time preserved"
        />
        <MetricCard
          label="Today's ROI"
          value={`$${today?.totalDollarValue || 0}`}
          icon="💰"
          highlight
          subtext="Productivity value"
        />
      </div>

      {/* Two Column Layout */}
      <div className="two-column">
        {/* Left: Leaderboard & Weekly Trend */}
        <div>
          <div className="section-header">
            <span className="icon">🏆</span>
            <h2>Flow Time Leaderboard</h2>
          </div>

          <Leaderboard entries={leaderboard || []} />

          <div className="section-header" style={{ marginTop: '24px' }}>
            <span className="icon">📈</span>
            <h2>Weekly Trend</h2>
          </div>

          <div className="metrics-grid" style={{ gridTemplateColumns: 'repeat(2, 1fr)' }}>
            <MetricCard
              label="Week Time Saved"
              value={`${weeklyROI?.timeSaved || 0}m`}
              icon="⏱️"
            />
            <MetricCard
              label="Week ROI"
              value={`$${weeklyROI?.dollarValue || 0}`}
              icon="💰"
              highlight
            />
          </div>

          <WeeklyChart 
            data={(weeklyTrend || []).map(d => ({
              date: d.date,
              flowTime: d.totalFlowTime,
              blocked: d.totalBlocked,
            }))} 
          />
        </div>

        {/* Right: Alerts & Recommendations */}
        <div>
          <div className="section-header">
            <span className="icon">⚠️</span>
            <h2>Alerts</h2>
            {(alerts?.length || 0) > 0 && (
              <span className="trend down">{alerts.length} issues</span>
            )}
          </div>

          {(alerts || []).length === 0 ? (
            <div className="alert-card success">
              <span className="alert-icon">✅</span>
              <div className="alert-content">
                <h4>All Clear</h4>
                <p>No team members below flow time threshold</p>
              </div>
            </div>
          ) : (
            alerts.map((alert, index) => {
              // Don't show raw user IDs
              const isUserId = (str) => str && (str.includes(':') || str.length > 20);
              const userName = (alert.name && !isUserId(alert.name)) 
                ? alert.name 
                : `Racer #${index + 1}`;
              return (
              <AlertCard
                key={index}
                priority="high"
                title={`Low Flow: ${userName}`}
                description={`${alert.flowPercentage}% flow time - ${alert.recommendation}`}
              />
              );
            })
          )}

          <div className="section-header" style={{ marginTop: '24px' }}>
            <span className="icon">🤖</span>
            <h2>AI Recommendations</h2>
          </div>

          {(recommendations || []).map((rec, index) => (
            <AlertCard
              key={index}
              priority={rec.priority}
              title={rec.title}
              description={rec.description}
              action={rec.action}
            />
          ))}
        </div>
      </div>

      {/* Weekly ROI Summary */}
      <div className="metric-card highlight" style={{ marginTop: '24px' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div>
            <div className="label">Weekly Productivity Value</div>
            <div className="value large">${weeklyROI?.dollarValue || 0}</div>
            <div className="subtext">
              Based on {weeklyROI?.timeSaved || 0} minutes saved × $60/hour
            </div>
          </div>
          <div style={{ fontSize: '64px' }}>💰</div>
        </div>
      </div>
    </div>
  );
}

export default ManagerDashboard;
