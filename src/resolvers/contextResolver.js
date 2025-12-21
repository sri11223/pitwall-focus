/**
 * PitWall Focus - Context Resolver
 * 
 * Handles saving and restoring workspace context
 * when urgent interruptions occur during flow state.
 */

import { 
  WorkspaceContext, 
  createContextFromState,
  formatContextForDisplay,
  calculateContextSavings,
} from '../core/contextManager.js';
import { getCombinedActivity, getCurrentUser } from '../utils/apiHelpers.js';
import { 
  getFlowState, 
  getSavedContext, 
  saveContext, 
  clearSavedContext,
  updateDailyMetrics,
} from '../storage/storageService.js';
import { TERMINOLOGY } from '../utils/constants.js';
import { getNow } from '../utils/timeUtils.js';

/**
 * Save Context Resolver
 * 
 * Captures current workspace state before an interruption.
 */
export async function saveContextResolver(payload) {
  console.log('[PitWall] 💾 Saving context');
  
  try {
    const user = await getCurrentUser();
    const userId = user.accountId;
    
    const { reason } = payload || {};
    
    // Get current flow state and activity
    const [flowState, activity] = await Promise.all([
      getFlowState(userId),
      getCombinedActivity(userId, 30),
    ]);
    
    // Create context from current state
    const context = createContextFromState(
      userId,
      flowState,
      activity,
      reason || `${TERMINOLOGY.contextSwitch}`
    );
    
    // Add any additional items from payload
    if (payload?.jiraTickets) {
      payload.jiraTickets.forEach(ticket => {
        context.addJiraTicket(ticket.key, ticket.summary);
      });
    }
    
    if (payload?.confluencePages) {
      payload.confluencePages.forEach(page => {
        context.addConfluencePage(page.id, page.title, page.url);
      });
    }
    
    if (payload?.notes) {
      context.notes = payload.notes;
    }
    
    // Save context
    await saveContext(userId, context.toJSON());
    
    console.log('[PitWall] Context saved:', context.getSummary());
    
    return {
      success: true,
      context: formatContextForDisplay(context),
      message: 'Workspace context saved for quick recovery',
    };
    
  } catch (error) {
    console.error('[PitWall] Save context error:', error);
    return {
      success: false,
      error: error.message,
    };
  }
}

/**
 * Restore Context Resolver
 * 
 * Retrieves saved context and provides URLs to restore workspace.
 */
export async function restoreContextResolver(payload) {
  console.log('[PitWall] 🔄 Restoring context');
  
  try {
    const user = await getCurrentUser();
    const userId = user.accountId;
    
    // Get saved context
    const savedData = await getSavedContext(userId);
    
    if (!savedData) {
      return {
        success: false,
        error: 'No saved context found',
        hasContext: false,
      };
    }
    
    const context = WorkspaceContext.fromJSON(savedData);
    
    // Get base URL from payload or use default
    const baseUrl = payload?.baseUrl || '';
    
    // Generate restore URLs
    const restoreUrls = context.getRestoreUrls(baseUrl);
    
    // Calculate time savings
    const savings = calculateContextSavings(context);
    
    // Mark as restored
    context.markRestored();
    await saveContext(userId, context.toJSON());
    
    // Update metrics with time saved
    await updateDailyMetrics(userId, {
      contextRestored: true,
      timeSavedFromRestore: savings.timeSavedMinutes,
    });
    
    console.log('[PitWall] Context restored, saved:', savings.timeSavedMinutes, 'minutes');
    
    return {
      success: true,
      hasContext: true,
      context: formatContextForDisplay(context),
      restoreUrls,
      savings,
      message: `Context restored! Saved ~${savings.timeSavedMinutes} minutes of recovery time.`,
    };
    
  } catch (error) {
    console.error('[PitWall] Restore context error:', error);
    return {
      success: false,
      error: error.message,
    };
  }
}

/**
 * Get Context Status
 * 
 * Check if user has a saved context available.
 */
export async function getContextStatus(userId) {
  try {
    const savedData = await getSavedContext(userId);
    
    if (!savedData) {
      return {
        hasContext: false,
        context: null,
      };
    }
    
    const context = WorkspaceContext.fromJSON(savedData);
    
    return {
      hasContext: true,
      context: formatContextForDisplay(context),
      isRestored: context.isRestored,
    };
    
  } catch (error) {
    console.error('[PitWall] Get context status error:', error);
    return {
      hasContext: false,
      error: error.message,
    };
  }
}

/**
 * Clear Context
 * 
 * Remove saved context (user dismissed it).
 */
export async function clearContextResolver(payload) {
  try {
    const user = await getCurrentUser();
    const userId = user.accountId;
    
    await clearSavedContext(userId);
    
    return {
      success: true,
      message: 'Context cleared',
    };
    
  } catch (error) {
    console.error('[PitWall] Clear context error:', error);
    return {
      success: false,
      error: error.message,
    };
  }
}
