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

// Import Rovo Agent service
import { rovoClassifier } from './services/rovoService.js';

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
  
  // Rovo Agent classifier
  rovoClassifier,
};

// Log on cold start
console.log('[PitWall Focus] 🏎️ App loaded with Rovo AI - Ready to protect your focus!');
