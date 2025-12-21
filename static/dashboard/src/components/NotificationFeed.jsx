/**
 * PitWall Focus - NotificationFeed Component
 * 
 * Shows history of blocked and urgent notifications.
 */
import React, { useState, useEffect } from 'react';
import { invoke } from '@forge/bridge';
import Spinner from '@atlaskit/spinner';
import Button from '@atlaskit/button';
import Badge from '@atlaskit/badge';
import Lozenge from '@atlaskit/lozenge';

function NotificationFeed() {
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState(null);
  const [filter, setFilter] = useState('all');

  const loadNotifications = async () => {
    setLoading(true);
    try {
      const result = await invoke('getNotificationHistory', { filter, limit: 50 });
      if (result.success) {
        setData(result.data);
      }
    } catch (error) {
      console.error('Failed to load notifications:', error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadNotifications();
  }, [filter]);

  const formatTime = (timestamp) => {
    if (!timestamp) return '';
    const date = new Date(timestamp);
    return date.toLocaleTimeString('en-US', { 
      hour: '2-digit', 
      minute: '2-digit',
      hour12: true 
    });
  };

  return (
    <div className="notification-feed slide-in">
      {/* Filter Buttons */}
      <div style={{ display: 'flex', gap: '8px', marginBottom: '16px' }}>
        <Button 
          appearance={filter === 'all' ? 'primary' : 'subtle'}
          onClick={() => setFilter('all')}
        >
          All ({data?.total || 0})
        </Button>
        <Button 
          appearance={filter === 'blocked' ? 'primary' : 'subtle'}
          onClick={() => setFilter('blocked')}
        >
          🛡️ Blocked ({data?.blockedCount || 0})
        </Button>
        <Button 
          appearance={filter === 'urgent' ? 'primary' : 'subtle'}
          onClick={() => setFilter('urgent')}
        >
          🚩 Urgent ({data?.urgentCount || 0})
        </Button>
        {loading && <Spinner size="small" />}
      </div>

      {/* Stats Summary */}
      <div className="metrics-grid" style={{ gridTemplateColumns: 'repeat(3, 1fr)', marginBottom: '16px' }}>
        <div className="metric-card">
          <div className="label">Total Processed</div>
          <div className="value">{data?.total || 0}</div>
        </div>
        <div className="metric-card highlight">
          <div className="label">🛡️ Deflected</div>
          <div className="value">{data?.blockedCount || 0}</div>
        </div>
        <div className="metric-card danger">
          <div className="label">🚩 Red Flags</div>
          <div className="value">{data?.urgentCount || 0}</div>
        </div>
      </div>

      {/* Notification List */}
      <div className="notification-list">
        {(!data?.notifications || data.notifications.length === 0) ? (
          <div className="empty-state">
            <div className="icon">📬</div>
            <h3>No Notifications Yet</h3>
            <p>Notifications will appear here as they are processed</p>
          </div>
        ) : (
          data.notifications.map((notif, index) => (
            <div 
              key={notif.id || index} 
              className={`notification-item ${notif.type}`}
            >
              <span className="notif-icon">
                {notif.type === 'urgent' ? '🚩' : '🛡️'}
              </span>
              <div className="notif-content">
                <div className="notif-title">
                  {notif.issueKey && (
                    <Badge appearance="primary">{notif.issueKey}</Badge>
                  )}
                  <Lozenge 
                    appearance={notif.type === 'urgent' ? 'removed' : 'moved'}
                    isBold
                  >
                    {notif.type === 'urgent' ? 'RED FLAG' : 'DEFLECTED'}
                  </Lozenge>
                </div>
                <div className="notif-body">{notif.content}</div>
                <div className="notif-meta">
                  {notif.sender && <span>From: {notif.sender}</span>}
                  {notif.time && <span> • {formatTime(notif.time)}</span>}
                  {notif.classification?.reason && (
                    <span> • {notif.classification.reason}</span>
                  )}
                </div>
              </div>
            </div>
          ))
        )}
      </div>

      {/* AI Classification Demo */}
      <div style={{ marginTop: '24px' }}>
        <div className="section-header">
          <span className="icon">🤖</span>
          <h2>AI Classification Demo</h2>
        </div>
        <div className="metric-card">
          <p style={{ margin: 0, color: '#6B778C', fontSize: '14px' }}>
            PitWall Focus uses Google Gemini AI to analyze each notification and determine 
            if it requires immediate attention (🚩 RED FLAG) or can be deferred (🛡️ DEFLECTED) 
            until your flow session ends.
          </p>
          <div style={{ marginTop: '12px', display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
            <Lozenge appearance="removed" isBold>Production Down → URGENT</Lozenge>
            <Lozenge appearance="removed" isBold>Security Alert → URGENT</Lozenge>
            <Lozenge appearance="moved" isBold>Thanks! → DEFERRED</Lozenge>
            <Lozenge appearance="moved" isBold>FYI Update → DEFERRED</Lozenge>
          </div>
        </div>
      </div>
    </div>
  );
}

export default NotificationFeed;
