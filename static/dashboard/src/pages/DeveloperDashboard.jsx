/**
 * PitWall Focus - Developer Dashboard Page
 * 
 * Premium dashboard with smooth animations and professional design.
 */
import React, { useState, useEffect } from 'react';
import { invoke } from '@forge/bridge';

import MetricCard from '../components/MetricCard';
import FlowStatusBanner from '../components/FlowStatusBanner';
import WeeklyChart from '../components/WeeklyChart';
import ContextRestoreCard from '../components/ContextRestoreCard';

function DeveloperDashboard() {
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);

  // Parse ADF (Atlassian Document Format) content to plain text
  const parseContent = (content) => {
    if (!content) return 'Notification blocked';
    
    // If it's already a string, check if it's JSON ADF
    if (typeof content === 'string') {
      if (content.startsWith('{') && content.includes('"type"')) {
        try {
          const adf = JSON.parse(content);
          return extractTextFromADF(adf);
        } catch {
          return content.substring(0, 100);
        }
      }
      return content.substring(0, 100);
    }
    
    // If it's an object, try to extract text
    if (typeof content === 'object') {
      return extractTextFromADF(content);
    }
    
    return String(content).substring(0, 100);
  };

  // Extract text from ADF nodes recursively
  const extractTextFromADF = (node) => {
    if (!node) return '';
    if (typeof node === 'string') return node;
    
    if (node.type === 'text') return node.text || '';
    if (node.type === 'mention') return `@${node.attrs?.text || 'user'}`;
    if (node.type === 'emoji') return node.attrs?.shortName || '😊';
    
    if (Array.isArray(node.content)) {
      return node.content.map(extractTextFromADF).join('');
    }
    
    return '';
  };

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
    const interval = setInterval(loadDashboard, 30000);
    return () => clearInterval(interval);
  }, []);

  if (loading && !data) {
    return (
      <div className="loading-container" style={{ height: '500px', background: 'var(--color-background-sunken)' }}>
        <div className="loading-icon">🏎️</div>
        <p className="loading-text">Loading your race stats...</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="empty-state">
        <div className="icon">⚠️</div>
        <h3>Unable to load dashboard</h3>
        <p>{error}</p>
        <button className="btn btn-primary" onClick={loadDashboard}>
          Try Again
        </button>
      </div>
    );
  }

  const { today, week, records, currentSession, hasSavedContext, savedContext } = data || {};

  return (
    <div className="developer-dashboard fade-in">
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
      <div className="section-header fade-in delay-1">
        <span className="icon">🏁</span>
        <h2>Today's Race Stats</h2>
        {loading && (
          <span style={{ marginLeft: 'auto', fontSize: '12px', color: 'var(--color-text-subtlest)' }}>
            Refreshing...
          </span>
        )}
      </div>

      <div className="metrics-grid">
        <MetricCard
          label="Qualifying Mode"
          value={today?.flowTimeFormatted || '< 1m'}
          icon="⏱️"
          highlight={today?.flowTime > 120}
          subtext={`${today?.sessions || 0} sessions today`}
          animationDelay={0.1}
        />
        <MetricCard
          label="Pit Crew Deflections"
          value={today?.blocked || 0}
          icon="🛡️"
          subtext={`${today?.deflectionRate || 0}% blocked`}
          animationDelay={0.2}
        />
        <MetricCard
          label="Recovery Time Saved"
          value={today?.timeSavedFormatted || '< 1m'}
          icon="⚡"
          highlight
          subtext="23 min per deflection"
          animationDelay={0.3}
        />
        <MetricCard
          label="Lap Value"
          value={`$${today?.dollarValue || 0}`}
          icon="💰"
          highlight
          subtext="Based on $60/hr"
          animationDelay={0.4}
        />
      </div>

      {/* Two Column Layout */}
      <div className="two-column">
        {/* Left: Weekly Trend */}
        <div className="fade-in delay-2">
          <div className="section-header">
            <span className="icon">📈</span>
            <h2>This Week's Performance</h2>
          </div>

          <div className="metrics-grid" style={{ gridTemplateColumns: 'repeat(2, 1fr)' }}>
            <MetricCard
              label="Total Flow Time"
              value={week?.flowTimeFormatted || '< 1m'}
              icon="🏎️"
            />
            <MetricCard
              label="Interruptions Blocked"
              value={week?.blocked || 0}
              icon="🛡️"
            />
            <MetricCard
              label="Time Saved"
              value={week?.timeSavedFormatted || '< 1m'}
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
        <div className="fade-in delay-3">
          <div className="section-header">
            <span className="icon">🏆</span>
            <h2>Personal Records</h2>
          </div>

          <MetricCard
            label="Personal Best - Longest Lap"
            value={records?.personalBest || '< 1m'}
            icon="🥇"
            highlight
            className="mb-24"
          />

          <div className="section-header mt-24">
            <span className="icon">📬</span>
            <h2>Recently Deflected</h2>
          </div>

          <div className="notification-list">
            {(data?.recentBlocked || []).length === 0 ? (
              <div className="empty-state" style={{ padding: '32px' }}>
                <div className="icon">🛡️</div>
                <p>No interruptions blocked yet today</p>
              </div>
            ) : (
              data.recentBlocked.map((notif, index) => (
                <div key={notif.id || index} className="notification-item blocked" style={{
                  background: '#E3FCEF',
                  border: '1px solid #ABF5D1',
                  borderRadius: '8px',
                  padding: '12px',
                  marginBottom: '8px',
                }}>
                  <span className="notif-icon">🛡️</span>
                  <div className="notif-content">
                    <div className="notif-title">
                      {notif.issueKey && (
                        <span className="badge badge-brand" style={{
                          background: '#0052CC',
                          color: 'white',
                          padding: '2px 8px',
                          borderRadius: '4px',
                          fontSize: '11px',
                          fontWeight: 'bold',
                        }}>{notif.issueKey}</span>
                      )}
                    </div>
                    <div className="notif-body" style={{ marginTop: '4px', color: '#172B4D' }}>
                      {parseContent(notif.content)}
                    </div>
                    <div className="notif-meta" style={{ marginTop: '4px', fontSize: '11px', color: '#6B778C' }}>
                      {notif.reason}
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* Flow Progress Bar */}
      <div className="section-header mt-24 fade-in delay-4">
        <span className="icon">📊</span>
        <h2>Daily Flow Target</h2>
      </div>

      <div className="metric-card fade-in delay-5" style={{ marginTop: '16px' }}>
        <div className="metric-label">Daily Flow Percentage (Target: 35%)</div>
        <div style={{ 
          position: 'relative',
          height: '32px', 
          background: 'var(--color-background-sunken)', 
          borderRadius: 'var(--radius-full)',
          overflow: 'hidden',
          marginTop: '12px',
          boxShadow: 'inset 0 2px 4px rgba(0,0,0,0.06)',
        }}>
          <div style={{
            position: 'absolute',
            top: 0,
            left: 0,
            height: '100%',
            width: `${Math.min(today?.flowPercentage || 0, 100)}%`,
            background: (today?.flowPercentage || 0) >= 35 
              ? 'var(--color-success-gradient)' 
              : 'var(--color-warning-gradient)',
            borderRadius: 'var(--radius-full)',
            transition: 'width 0.8s cubic-bezier(0.4, 0, 0.2, 1)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'flex-end',
            paddingRight: '12px',
          }}>
            <span style={{ 
              color: 'white', 
              fontWeight: 700, 
              fontSize: '12px',
              textShadow: '0 1px 2px rgba(0,0,0,0.2)',
            }}>
              {today?.flowPercentage || 0}%
            </span>
          </div>
          
          {/* Target marker */}
          <div style={{
            position: 'absolute',
            top: 0,
            left: '35%',
            height: '100%',
            width: '2px',
            background: 'var(--color-text)',
            opacity: 0.3,
          }} />
        </div>
        
        <div className="metric-subtext" style={{ 
          marginTop: '12px', 
          display: 'flex', 
          alignItems: 'center', 
          justifyContent: 'space-between' 
        }}>
          <span>
            {(today?.flowPercentage || 0) >= 35 
              ? '🏆 Target achieved! Keep racing!' 
              : `📈 ${35 - (today?.flowPercentage || 0)}% to go`
            }
          </span>
          <span style={{ 
            padding: '4px 8px', 
            background: 'var(--color-background-sunken)', 
            borderRadius: 'var(--radius-sm)',
            fontSize: '11px',
          }}>
            Target: 35%
          </span>
        </div>
      </div>
    </div>
  );
}

export default DeveloperDashboard;
