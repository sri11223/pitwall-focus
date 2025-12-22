/**
 * PitWall Focus - Main Dashboard App
 * 
 * Premium F1-themed productivity dashboard with modern design.
 */
import React, { useState, useEffect } from 'react';
import { invoke, view } from '@forge/bridge';
import Tabs, { Tab, TabList, TabPanel } from '@atlaskit/tabs';

import DeveloperDashboard from './pages/DeveloperDashboard';
import ManagerDashboard from './pages/ManagerDashboard';
import NotificationFeed from './components/NotificationFeed';
import './styles/racing-theme.css';

function App() {
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState(0);
  const [context, setContext] = useState(null);

  useEffect(() => {
    async function init() {
      try {
        const ctx = await view.getContext();
        setContext(ctx);
        
        // Auto-clear any stale ghost sessions on load
        try {
          await invoke('clearStaleSessions');
          console.log('[PitWall] Cleared stale sessions');
        } catch (e) {
          console.log('[PitWall] Could not clear stale sessions:', e);
        }
      } catch (error) {
        console.error('Failed to get context:', error);
      } finally {
        setLoading(false);
      }
    }
    init();
  }, []);

  if (loading) {
    return (
      <div className="loading-container">
        <div className="loading-icon">🏎️</div>
        <p className="loading-text">Warming up engines...</p>
      </div>
    );
  }

  return (
    <div className="pitwall-app">
      <header className="pitwall-header">
        <div className="header-content">
          <div className="logo-section">
            <span className="logo-icon">🏎️</span>
            <h1>PitWall Focus</h1>
          </div>
          <p className="tagline">AI-Powered Productivity Shield</p>
        </div>
      </header>

      <main className="pitwall-main">
        <Tabs onChange={setActiveTab} selected={activeTab}>
          <TabList>
            <Tab>🏁 My Race Stats</Tab>
            <Tab>📊 Team Pit Wall</Tab>
            <Tab>📬 Notification Feed</Tab>
          </TabList>

          <TabPanel>
            <DeveloperDashboard />
          </TabPanel>

          <TabPanel>
            <ManagerDashboard />
          </TabPanel>

          <TabPanel>
            <NotificationFeed />
          </TabPanel>
        </Tabs>
      </main>

      <footer className="pitwall-footer">
        <p>🏆 Every developer deserves a Race Engineer</p>
      </footer>
    </div>
  );
}

export default App;
