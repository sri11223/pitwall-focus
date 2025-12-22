/**
 * PitWall Focus - Main Entry Point
 * 
 * Exports all Forge resolvers and functions.
 * This is the main entry point referenced in manifest.yml
 */

// Import all resolvers
import { panelResolver } from './resolvers/panelResolver.js';
import { dashboardResolver } from './resolvers/dashboardResolver.js';
import { flowMonitor } from './resolvers/flowResolver.js';
import { notificationHandler, issueEventHandler } from './resolvers/notificationResolver.js';
import { classifyNotificationResolver } from './resolvers/notificationResolver.js';
import { saveContextResolver, restoreContextResolver } from './resolvers/contextResolver.js';

// Import Rovo Agent service (original)
import { rovoClassifier } from './services/rovoService.js';

// Import NEW Rovo Agent resolvers (Level 1-5 features)
import { rovoAgentResolver } from './resolvers/rovoAgentResolver.js';

// Export all resolvers for Forge
export {
  // Panel resolver for Jira issue panel
  panelResolver,
  
  // Dashboard resolver for global pages
  dashboardResolver,
  
  // Scheduled trigger for flow monitoring
  flowMonitor,
  
  // Web trigger for notification handling
  notificationHandler,
  
  // Jira event trigger handler
  issueEventHandler,
  
  // Function for notification classification
  classifyNotificationResolver as classifyNotification,
  
  // Context management functions
  saveContextResolver as saveContext,
  restoreContextResolver as restoreContext,
  
  // Original Rovo Agent classifier
  rovoClassifier,
};

// Export NEW Rovo Agent functions (Level 1: Multiple Actions)
export const startFocusSession = rovoAgentResolver.startFocusSession;
export const endFocusSession = rovoAgentResolver.endFocusSession;
export const getFlowAnalytics = rovoAgentResolver.getFlowAnalytics;
export const getFlowStateAction = rovoAgentResolver.getFlowState;
export const deferNotification = rovoAgentResolver.deferNotification;
export const getDeferredNotifications = rovoAgentResolver.getDeferredNotifications;
export const clearDeferredNotifications = rovoAgentResolver.clearDeferredNotifications;
export const suggestFocusTime = rovoAgentResolver.suggestFocusTime;
export const saveWorkContext = rovoAgentResolver.saveWorkContext;
export const restoreWorkContext = rovoAgentResolver.restoreWorkContext;

// Log on cold start
console.log('[PitWall Focus] 🏎️ App loaded with Level 1-5 Rovo AI - Ready to protect your focus!');

