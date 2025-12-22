/**
 * PitWall Focus - Panel Resolver
 * 
 * Handles the Jira issue panel that shows flow status on tickets.
 * Displays current flow state, lap time, and protection status.
 */

import Resolver from '@forge/resolver';
import { getCurrentUser, getJiraIssue } from '../utils/apiHelpers.js';
import { getFlowState, getDailyMetrics, getBlockedNotifications, saveFlowState, saveDailyMetrics, getSavedContext, saveContext, clearSavedContext, getFlowSessions, saveFlowSessions } from '../storage/storageService.js';
import { TERMINOLOGY, COLORS } from '../utils/constants.js';
import { formatDuration, getToday } from '../utils/timeUtils.js';
import { wrapResolver } from '../utils/errors.js';
import { classifyNotification } from '../core/aiClassifier.js';

const resolver = new Resolver();

// FLOW THRESHOLD: 2 minutes for testing (change to 30 for production)
const FLOW_THRESHOLD = 2;

/**
 * Track activity - called when user views the panel
 */
async function trackActivity(userId) {
  const now = Date.now();
  const today = getToday();
  
  console.log('[PitWall] trackActivity called for user:', userId);
  
  // Get current flow state
  let flowState = await getFlowState(userId);
  
  console.log('[PitWall] Current flowState:', JSON.stringify(flowState));
  
  if (!flowState) {
    flowState = {
      session: {
        isActive: false,
        startTime: null,
        lastActivity: null,
        duration: 0,
      },
    };
  }
  
  const lastActivity = flowState.session?.lastActivity || 0;
  const timeSinceLastActivity = (now - lastActivity) / 1000 / 60; // minutes
  
  console.log('[PitWall] Time since last activity:', timeSinceLastActivity, 'minutes');
  
  // If last activity was within 5 minutes, continue session
  if (lastActivity && timeSinceLastActivity < 5) {
    // Update duration
    const sessionStart = flowState.session.startTime || now;
    const duration = Math.floor((now - sessionStart) / 1000 / 60); // minutes
    
    flowState.session = {
      isActive: true,
      startTime: sessionStart,
      lastActivity: now,
      duration: duration,
    };
    console.log('[PitWall] Continuing session, duration:', duration);
  } else {
    // Start new session
    flowState.session = {
      isActive: true,
      startTime: now,
      lastActivity: now,
      duration: 0,
    };
    console.log('[PitWall] Starting NEW session');
  }
  
  // Save flow state
  console.log('[PitWall] Saving flowState:', JSON.stringify(flowState));
  await saveFlowState(userId, flowState);
  
  // Update daily metrics if in flow
  if (flowState.session.duration >= FLOW_THRESHOLD) {
    let metrics = await getDailyMetrics(userId);
    if (!metrics || metrics.date !== today) {
      metrics = { date: today, totalFlowTime: 0, sessions: 0 };
    }
    metrics.totalFlowTime = flowState.session.duration;
    await saveDailyMetrics(userId, metrics);
    console.log('[PitWall] Updated metrics:', JSON.stringify(metrics));
  }
  
  return flowState;
}

/**
 * Get flow status for the issue panel
 */
resolver.define('getFlowStatus', async ({ context, payload }) => {
  try {
    const user = await getCurrentUser();
    const userId = user.accountId;
    
    // DEMO MODE: Check if demo is requested
    const demoMode = payload?.demo === true;
    
    // TRACK ACTIVITY: This updates flow state when user views panel
    // Skip tracking in demo mode
    if (!demoMode) {
      await trackActivity(userId);
    }
    
    // Get updated flow state
    const flowState = await getFlowState(userId);
    const metrics = await getDailyMetrics(userId);
    const blocked = await getBlockedNotifications(userId);
    
    // In demo mode, simulate active flow
    const actualDuration = flowState?.session?.duration || 0;
    const duration = demoMode ? 47 : actualDuration;
    
    // Determine status
    const isInFlow = demoMode || (flowState?.session?.isActive && 
                     flowState?.session?.duration >= FLOW_THRESHOLD);
    
    const status = isInFlow 
      ? TERMINOLOGY.flowActive 
      : flowState?.session?.isActive 
        ? TERMINOLOGY.flowStarting 
        : TERMINOLOGY.flowInactive;
    
    // REAL DATA ONLY - no fake numbers
    const blockedCount = demoMode ? 12 : blocked.length;
    const todayFlowTime = demoMode ? 127 : (metrics?.totalFlowTime || 0);
    
    return {
      success: true,
      data: {
        isInFlow,
        isSessionActive: flowState?.session?.isActive || false, // NEW: Session started but not yet in deep flow
        status,
        statusColor: isInFlow ? COLORS.flowActive : COLORS.neutral,
        duration,
        durationFormatted: formatDuration(duration),
        lapTime: duration >= FLOW_THRESHOLD ? `${duration} min` : 'Building...',
        blockedCount,
        todayFlowTime,
        todayFlowFormatted: formatDuration(todayFlowTime),
        protection: isInFlow ? TERMINOLOGY.flowProtection : 'Inactive',
        demoMode,
        flowThreshold: FLOW_THRESHOLD,
        user: {
          name: user.displayName,
          accountId: userId,
        },
      },
    };
  } catch (error) {
    console.error('[PitWall] Panel getFlowStatus error:', error);
    return {
      success: false,
      error: error.message,
      data: {
        isInFlow: false,
        status: TERMINOLOGY.flowInactive,
        statusColor: COLORS.neutral,
        duration: 0,
        durationFormatted: '0m',
        lapTime: '--:--',
        blockedCount: 0,
        todayFlowTime: 0,
        todayFlowFormatted: '0m',
        protection: 'Error',
      },
    };
  }
});

/**
 * Get quick stats for the panel
 */
resolver.define('getQuickStats', async ({ context }) => {
  try {
    const user = await getCurrentUser();
    const userId = user.accountId;
    
    const metrics = await getDailyMetrics(userId);
    const blocked = await getBlockedNotifications(userId);
    
    // Calculate values
    const blockedCount = blocked.length;
    const timeSaved = blockedCount * 23; // minutes
    const dollarValue = Math.round((timeSaved / 60) * 60); // $60/hour
    
    return {
      success: true,
      data: {
        blockedToday: blockedCount,
        timeSavedMinutes: timeSaved,
        timeSavedFormatted: formatDuration(timeSaved),
        dollarValue: `$${dollarValue}`,
        flowTimeToday: formatDuration(metrics.totalFlowTime || 0),
        sessionsToday: metrics.sessions?.length || 0,
      },
    };
  } catch (error) {
    console.error('[PitWall] Panel getQuickStats error:', error);
    return {
      success: false,
      error: error.message,
    };
  }
});

/**
 * Toggle flow state manually
 */
resolver.define('toggleFlow', async ({ payload, context }) => {
  try {
    const user = await getCurrentUser();
    const userId = user.accountId;
    
    const currentState = await getFlowState(userId);
    const { action } = payload; // 'start' or 'stop'
    
    if (action === 'start') {
      // Manual flow start
      const newState = {
        session: {
          isActive: true,
          startTime: new Date().toISOString(),
          duration: 0,
          product: 'manual',
          activityScore: 0,
        },
        lastActivityTime: Date.now(),
      };
      
      await saveFlowState(userId, newState);
      
      return {
        success: true,
        message: `${TERMINOLOGY.startFlow} - Flow protection started!`,
        isInFlow: true,
      };
    } else {
      // Manual flow stop
      if (currentState?.session) {
        // Save session to history
        const sessions = await getFlowSessions(userId);
        sessions.push({
          ...currentState.session,
          endTime: new Date().toISOString(),
          isActive: false,
        });
        await saveFlowSessions(userId, sessions);
      }
      
      await saveFlowState(userId, null);
      
      return {
        success: true,
        message: `${TERMINOLOGY.endFlow} - Flow session ended`,
        isInFlow: false,
      };
    }
  } catch (error) {
    console.error('[PitWall] toggleFlow error:', error);
    return {
      success: false,
      error: error.message,
    };
  }
});

/**
 * Save current work context - automatically captures issue details and comments
 */
resolver.define('saveContext', async ({ payload, context }) => {
  try {
    const user = await getCurrentUser();
    const userId = user.accountId;
    const { issueKey, notes } = payload || {};
    
    // Get current flow state
    const flowState = await getFlowState(userId);
    
    // Auto-fetch issue details if issueKey provided
    let issueDetails = null;
    let recentComments = [];
    
    if (issueKey) {
      try {
        // Dynamically import to avoid circular dependencies
        const { getJiraIssue, getIssueComments } = await import('../utils/apiHelpers.js');
        
        // Fetch issue details
        const issue = await getJiraIssue(issueKey);
        issueDetails = {
          key: issueKey,
          summary: issue.fields?.summary || '',
          status: issue.fields?.status?.name || '',
          priority: issue.fields?.priority?.name || '',
          assignee: issue.fields?.assignee?.displayName || 'Unassigned',
        };
        
        // Fetch recent comments
        recentComments = await getIssueComments(issueKey, 3);
      } catch (err) {
        console.log('[PitWall] Could not fetch issue details:', err.message);
      }
    }
    
    // Create comprehensive context object
    const contextData = {
      savedAt: new Date().toISOString(),
      userId,
      flowDuration: flowState?.session?.duration || 0,
      issueKey: issueKey || null,
      notes: notes || '',
      reason: 'Manual save before interruption',
      // Auto-captured data
      issueDetails,
      recentComments,
    };
    
    await saveContext(userId, contextData);
    
    console.log('[PitWall] 💾 Context saved for user:', userId, 'with', recentComments.length, 'comments');
    
    return {
      success: true,
      message: '💾 Context saved! Issue details and comments captured.',
      savedAt: contextData.savedAt,
      captured: {
        hasIssueDetails: !!issueDetails,
        commentsCount: recentComments.length,
      },
    };
  } catch (error) {
    console.error('[PitWall] saveContext error:', error);
    return {
      success: false,
      error: error.message,
    };
  }
});

/**
 * Restore saved context
 */
resolver.define('restoreContext', async ({ context }) => {
  try {
    const user = await getCurrentUser();
    const userId = user.accountId;
    
    const savedData = await getSavedContext(userId);
    
    if (!savedData) {
      return {
        success: false,
        hasContext: false,
        message: 'No saved context found',
      };
    }
    
    // Calculate time saved (context switch typically costs 23 minutes)
    const timeSaved = 23;
    
    // Clear the saved context after restore
    await clearSavedContext(userId);
    
    console.log('[PitWall] 🔄 Context restored for user:', userId);
    
    return {
      success: true,
      hasContext: true,
      context: savedData,
      timeSaved,
      message: `🔄 Context restored! Saved ~${timeSaved} minutes of recovery time.`,
    };
  } catch (error) {
    console.error('[PitWall] restoreContext error:', error);
    return {
      success: false,
      error: error.message,
    };
  }
});

/**
 * Get saved context status
 */
resolver.define('getContextStatus', async ({ context }) => {
  try {
    const user = await getCurrentUser();
    const userId = user.accountId;
    
    const savedData = await getSavedContext(userId);
    
    return {
      success: true,
      hasContext: !!savedData,
      context: savedData,
    };
  } catch (error) {
    console.error('[PitWall] getContextStatus error:', error);
    return {
      success: false,
      error: error.message,
    };
  }
});

/**
 * Test AI Classification - Demo the Gemini integration
 */
resolver.define('testAIClassification', async ({ payload }) => {
  try {
    const { testMessage } = payload || {};
    
    const message = testMessage || 'Production server is down! Critical issue needs immediate attention.';
    
    console.log('[PitWall] 🤖 Testing AI classification with:', message);
    
    const result = await classifyNotification({
      content: message,
      priority: 'High',
      type: 'test',
    });
    
    return {
      success: true,
      input: message,
      classification: {
        decision: result.decision,
        confidence: result.confidence,
        reason: result.reason,
        method: result.method,
        isUrgent: result.isUrgent(),
        displayStatus: result.getDisplayStatus(),
      },
    };
  } catch (error) {
    console.error('[PitWall] testAIClassification error:', error);
    return {
      success: false,
      error: error.message,
    };
  }
});

/**
 * Get full panel data with all features
 */
resolver.define('getFullPanelData', async ({ context: ctx }) => {
  try {
    const user = await getCurrentUser();
    const userId = user.accountId;
    
    // Track activity
    await trackActivity(userId);
    
    // Get all data in parallel
    const [flowState, metrics, blocked, savedContext] = await Promise.all([
      getFlowState(userId),
      getDailyMetrics(userId),
      getBlockedNotifications(userId),
      getSavedContext(userId),
    ]);
    
    const duration = flowState?.session?.duration || 0;
    const isInFlow = flowState?.session?.isActive && duration >= FLOW_THRESHOLD;
    
    return {
      success: true,
      data: {
        // Flow status
        isInFlow,
        status: isInFlow ? TERMINOLOGY.flowActive : (duration > 0 ? TERMINOLOGY.flowStarting : TERMINOLOGY.flowInactive),
        duration,
        lapTime: duration >= FLOW_THRESHOLD ? `${duration} min` : 'Building...',
        flowThreshold: FLOW_THRESHOLD,
        
        // Stats
        blockedCount: blocked.length,
        timeSaved: blocked.length * 23,
        todayFlowTime: metrics?.totalFlowTime || 0,
        todayFlowFormatted: formatDuration(metrics?.totalFlowTime || 0),
        
        // Context
        hasContext: !!savedContext,
        savedContext: savedContext,
        
        // Protection status
        protection: isInFlow ? TERMINOLOGY.flowProtection : 'Inactive',
        
        // User
        user: {
          name: user.displayName,
          accountId: userId,
        },
      },
    };
  } catch (error) {
    console.error('[PitWall] getFullPanelData error:', error);
    return {
      success: false,
      error: error.message,
    };
  }
});

// Export the resolver
export const panelResolver = resolver.getDefinitions();
