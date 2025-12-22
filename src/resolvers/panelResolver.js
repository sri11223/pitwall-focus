/**
 * PitWall Focus - Panel Resolver
 * 
 * Handles the Jira issue panel that shows flow status on tickets.
 * Displays current flow state, lap time, and protection status.
 */

import Resolver from '@forge/resolver';
import { getCurrentUser, getJiraIssue, getIssueFullContext, getWhatsNext, logWorkTime, addIssueComment, transitionIssue, getAvailableTransitions } from '../utils/apiHelpers.js';
import { getFlowState, getDailyMetrics, getBlockedNotifications, saveFlowState, saveDailyMetrics, getSavedContext, saveContext, clearSavedContext, getFlowSessions, saveFlowSessions, updateTeamMetrics } from '../storage/storageService.js';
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
    const { action, issueKey } = payload; // 'start' or 'stop', optional issueKey
    
    // Get current state for this specific issue (or global if no issueKey)
    const currentState = await getFlowState(userId, issueKey);
    
    console.log('[PitWall] toggleFlow called:', action, 'for user:', userId, 'issue:', issueKey || 'global');
    
    if (action === 'start') {
      // Manual flow start for this issue
      const now = Date.now();
      const newState = {
        session: {
          isActive: true,
          startTime: now,
          lastActivity: now,
          duration: 0,
          product: 'manual',
          activityScore: 0,
          issueKey: issueKey || null, // Track which issue this is for
        },
        lastActivityTime: now,
      };
      
      await saveFlowState(userId, newState, issueKey);
      console.log('[PitWall] Flow started successfully for issue:', issueKey || 'global');
      
      // Auto-transition to "In Progress" if requested
      let transitionResult = null;
      if (issueKey && payload.autoTransition) {
        transitionResult = await transitionIssue(issueKey, 'progress');
      }
      
      return {
        success: true,
        message: `${TERMINOLOGY.startFlow} - Flow protection started!`,
        isInFlow: true,
        issueKey,
        transitionResult,
      };
    } else {
      // Manual flow stop - save proper ended state, not null
      console.log('[PitWall] Ending flow session for issue:', issueKey || 'global');
      
      // Calculate session duration
      const sessionDuration = currentState?.session?.startTime 
        ? Math.round((Date.now() - currentState.session.startTime) / 1000 / 60) // in minutes
        : 0;
      
      // AUTO-LOG WORK TIME if we have an issue and duration > 0
      let workLogResult = null;
      if (issueKey && sessionDuration >= 1 && payload.autoLogTime !== false) {
        const comment = `⏱️ Focus session via PitWall (${sessionDuration} min)`;
        workLogResult = await logWorkTime(issueKey, sessionDuration, comment);
        console.log('[PitWall] Auto-logged work time:', workLogResult);
      }
      
      if (currentState?.session) {
        // Save session to history
        try {
          const sessions = await getFlowSessions(userId);
          sessions.push({
            ...currentState.session,
            endTime: Date.now(),
            isActive: false,
            issueKey: issueKey || null,
            duration: sessionDuration,
            workLogged: workLogResult?.success || false,
          });
          await saveFlowSessions(userId, sessions);
          
          // UPDATE TEAM METRICS with user's data
          const blocked = await getBlockedNotifications(userId);
          const metrics = await getDailyMetrics(userId);
          const user = await getCurrentUser();
          await updateTeamMetrics(userId, {
            name: user.displayName,
            totalFlowTime: (metrics?.totalFlowTime || 0) + sessionDuration,
            blockedCount: blocked.length,
            timeSaved: blocked.length * 23,
            sessionsToday: sessions.length,
            lastSession: {
              duration: sessionDuration,
              endTime: Date.now(),
              issueKey: issueKey,
            },
          });
          console.log('[PitWall] Updated team metrics for user:', userId);
        } catch (err) {
          console.log('[PitWall] Could not save session/team data:', err.message);
        }
      }
      
      // Set to inactive state (not null)
      const endedState = {
        session: {
          isActive: false,
          startTime: null,
          lastActivity: null,
          duration: 0,
        },
      };
      
      // Clear BOTH global and issue-specific flow states
      await saveFlowState(userId, endedState, issueKey);
      await saveFlowState(userId, endedState); // Also clear global state
      console.log('[PitWall] Flow ended successfully for issue:', issueKey || 'global');
      
      return {
        success: true,
        message: workLogResult?.success 
          ? `${TERMINOLOGY.endFlow} - ${sessionDuration}m logged to ${issueKey}!`
          : `${TERMINOLOGY.endFlow} - Flow session ended`,
        isInFlow: false,
        issueKey,
        sessionDuration,
        workLogResult,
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
 * Simulate a deflected notification (for testing/demos)
 * In production, this happens automatically when events occur during focus mode
 */
resolver.define('simulateDeflection', async ({ payload, context }) => {
  try {
    const user = await getCurrentUser();
    const userId = user.accountId;
    const { issueKey, type } = payload || {};
    
    // Import addBlockedNotification
    const { addBlockedNotification, getBlockedNotifications } = await import('../storage/storageService.js');
    
    // Generate realistic notification based on type
    const notificationTypes = [
      { type: 'comment', content: 'Can we discuss the approach here?', sender: 'Team Member' },
      { type: 'mention', content: '@you What do you think about this?', sender: 'Product Manager' },
      { type: 'status', content: 'Related issue moved to Review', sender: 'Jira' },
      { type: 'pr', content: 'PR #42 needs your review', sender: 'GitHub Bot' },
      { type: 'slack', content: 'Quick question about the sprint...', sender: 'Slack' },
    ];
    
    const randomType = notificationTypes[Math.floor(Math.random() * notificationTypes.length)];
    const notification = {
      id: `sim_${Date.now()}`,
      userId,
      type: type || randomType.type,
      content: randomType.content,
      issueKey: issueKey || 'SIM-123',
      sender: randomType.sender,
      blockedAt: new Date().toISOString(),
      classification: {
        decision: 'defer',
        confidence: 0.85,
        urgency: 0.2,
        reason: 'Non-urgent during focus mode',
      },
    };
    
    // Save to blocked notifications
    await addBlockedNotification(userId, notification);
    
    // Get updated count
    const blocked = await getBlockedNotifications(userId);
    
    console.log('[PitWall] Simulated deflection saved. Total blocked:', blocked.length);
    
    return {
      success: true,
      message: `🛡️ Deflected: "${randomType.content}"`,
      blockedCount: blocked.length,
      notification,
    };
  } catch (error) {
    console.error('[PitWall] simulateDeflection error:', error);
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
    
    // Save context - per-issue if issueKey provided
    await saveContext(userId, contextData, issueKey || null);
    
    console.log('[PitWall] 💾 Context saved for user:', userId, 'issue:', issueKey, 'with', recentComments.length, 'comments');
    
    return {
      success: true,
      message: '💾 Context saved! Issue details and comments captured.',
      savedAt: contextData.savedAt,
      captured: {
        hasIssueDetails: !!issueDetails,
        commentsCount: recentComments.length,
        issueKey: issueKey || null,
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
 * Restore saved context - can restore per-issue or global
 */
resolver.define('restoreContext', async ({ context, payload }) => {
  try {
    const user = await getCurrentUser();
    const userId = user.accountId;
    const { issueKey } = payload || {};
    
    // Try per-issue first, then fall back to global
    let savedData = issueKey ? await getSavedContext(userId, issueKey) : null;
    if (!savedData) {
      savedData = await getSavedContext(userId);
    }
    
    if (!savedData) {
      return {
        success: false,
        hasContext: false,
        message: 'No saved context found',
      };
    }
    
    // Calculate time saved (context switch typically costs 23 minutes)
    const timeSaved = 23;
    
    // Clear the saved context after restore (clear both per-issue and global)
    if (savedData.issueKey) {
      await clearSavedContext(userId, savedData.issueKey);
    }
    await clearSavedContext(userId);
    
    console.log('[PitWall] 🔄 Context restored for user:', userId, 'issue:', savedData.issueKey);
    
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
 * Get saved context status - checks for per-issue or global context
 */
resolver.define('getContextStatus', async ({ context, payload }) => {
  try {
    const user = await getCurrentUser();
    const userId = user.accountId;
    const { issueKey } = payload || {};
    
    // Check per-issue first, then global
    let savedData = issueKey ? await getSavedContext(userId, issueKey) : null;
    if (!savedData) {
      savedData = await getSavedContext(userId);
    }
    
    return {
      success: true,
      hasContext: !!savedData,
      context: savedData,
      contextType: savedData?.issueKey ? 'per-issue' : 'global',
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
resolver.define('getFullPanelData', async ({ payload, context: ctx }) => {
  try {
    const user = await getCurrentUser();
    const userId = user.accountId;
    const issueKey = payload?.issueKey || null; // Get issue key from payload
    
    console.log('[PitWall] getFullPanelData for user:', userId, 'issue:', issueKey || 'global');
    
    // Get all data in parallel - use per-issue flow state if issueKey provided
    const [flowState, metrics, blocked, savedContext] = await Promise.all([
      getFlowState(userId, issueKey), // Per-issue flow state
      getDailyMetrics(userId),
      getBlockedNotifications(userId),
      getSavedContext(userId, issueKey), // Per-issue context
    ]);
    
    // CALCULATE DURATION DYNAMICALLY from startTime (not stored duration)
    const isSessionActive = flowState?.session?.isActive || false;
    const sessionStartTime = flowState?.session?.startTime || null;
    
    // Calculate live duration in minutes
    let duration = 0;
    let durationSeconds = 0;
    if (isSessionActive && sessionStartTime) {
      const now = Date.now();
      durationSeconds = Math.floor((now - sessionStartTime) / 1000);
      duration = Math.floor(durationSeconds / 60); // minutes
    }
    
    const isInFlow = isSessionActive && duration >= FLOW_THRESHOLD; // Deep flow (2+ min)
    
    // Calculate issue-specific focus time from sessions
    const todaySessions = await getFlowSessions(userId);
    const issueSessionsTime = todaySessions
      .filter(s => s.issueKey === issueKey && s.duration > 0)
      .reduce((sum, s) => sum + (s.duration || 0), 0);
    const issueTotalFocusTime = issueSessionsTime + (isSessionActive ? duration : 0);
    
    console.log('[PitWall] getFullPanelData - issue:', issueKey, 'isSessionActive:', isSessionActive, 
                'startTime:', sessionStartTime, 'duration:', duration, 'seconds:', durationSeconds, 'isInFlow:', isInFlow);
    
    return {
      success: true,
      data: {
        // Flow status
        isInFlow,
        isSessionActive, // This tells the UI if session is running (even if building)
        status: isInFlow ? TERMINOLOGY.flowActive : (isSessionActive ? TERMINOLOGY.flowStarting : TERMINOLOGY.flowInactive),
        duration,
        durationSeconds, // For live timer
        sessionStartTime, // IMPORTANT: Return startTime so UI can continue timer on refresh
        lapTime: duration >= FLOW_THRESHOLD ? `${duration} min` : 'Building...',
        flowThreshold: FLOW_THRESHOLD,
        issueKey, // Return the issue key
        
        // Stats - ISSUE-SPECIFIC
        blockedCount: blocked.length,
        timeSaved: blocked.length * 23,
        todayFlowTime: issueTotalFocusTime, // Issue-specific focus time
        todayFlowFormatted: formatDuration(issueTotalFocusTime),
        globalFlowTime: metrics?.totalFlowTime || 0, // Also include global for reference
        globalFlowFormatted: formatDuration(metrics?.totalFlowTime || 0),
        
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

// =============================================================================
// AUTO-CONTEXT CAPTURE - Get full issue context when starting focus
// =============================================================================
resolver.define('getIssueContext', async ({ payload }) => {
  try {
    const { issueKey } = payload;
    
    if (!issueKey) {
      return { success: false, error: 'No issue key provided' };
    }
    
    console.log('[PitWall] Getting full context for issue:', issueKey);
    
    const context = await getIssueFullContext(issueKey);
    
    if (!context) {
      return { success: false, error: 'Failed to fetch issue context' };
    }
    
    // Generate a "last time summary" if there are comments
    let lastTimeSummary = null;
    if (context.comments && context.comments.length > 0) {
      const lastComment = context.comments[context.comments.length - 1];
      lastTimeSummary = `Last activity: ${lastComment.author} commented "${lastComment.body.slice(0, 100)}${lastComment.body.length > 100 ? '...' : ''}"`;
    } else if (context.recentChanges && context.recentChanges.length > 0) {
      const lastChange = context.recentChanges[context.recentChanges.length - 1];
      lastTimeSummary = `Last change by ${lastChange.author}: ${lastChange.changes}`;
    }
    
    return {
      success: true,
      context: {
        ...context,
        lastTimeSummary,
      },
    };
  } catch (error) {
    console.error('[PitWall] getIssueContext error:', error);
    return { success: false, error: error.message };
  }
});

// =============================================================================
// SMART "WHAT'S NEXT" - AI-powered work suggestions
// =============================================================================
resolver.define('getWhatsNextSuggestions', async () => {
  try {
    const user = await getCurrentUser();
    const userId = user.accountId;
    
    console.log('[PitWall] Getting What\'s Next for user:', userId);
    
    const suggestions = await getWhatsNext(userId);
    
    return {
      success: true,
      ...suggestions,
    };
  } catch (error) {
    console.error('[PitWall] getWhatsNextSuggestions error:', error);
    return { success: false, error: error.message };
  }
});

// Export the resolver
export const panelResolver = resolver.getDefinitions();
