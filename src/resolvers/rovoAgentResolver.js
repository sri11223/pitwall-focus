/**
 * PitWall Focus - Rovo Agent Resolver
 * 
 * Level 1-5 Features: Complete AI Race Engineer
 * Multiple actions that make the agent a TRUE AI teammate
 */

import Resolver from '@forge/resolver';
import { storage } from '@forge/api';
import { getCurrentUser, getJiraIssue, getIssueComments } from '../utils/apiHelpers.js';
import { getFlowState, saveFlowState, getDailyMetrics, saveDailyMetrics, getBlockedNotifications, getSavedContext, saveContext, clearSavedContext, getFlowSessions, saveFlowSessions } from '../storage/storageService.js';
import { TERMINOLOGY, STORAGE_KEYS } from '../utils/constants.js';
import { getToday, formatDuration } from '../utils/timeUtils.js';
import { classifyNotification } from '../core/aiClassifier.js';

const resolver = new Resolver();

// Helper: Short userId for storage
const shortId = (userId) => userId ? userId.slice(-12) : 'unknown';

// =============================================================================
// ACTION 1: CLASSIFY NOTIFICATION (Original)
// =============================================================================
resolver.define('rovoClassifier', async ({ payload }) => {
  try {
    const { message, context: workContext } = payload;
    
    if (!message) {
      return {
        success: false,
        error: 'No message provided to classify',
      };
    }
    
    console.log('[PitWall Rovo] 🤖 Classifying message:', message.substring(0, 50));
    
    const result = await classifyNotification({
      content: message,
      context: workContext || '',
    });
    
    return {
      success: true,
      classification: {
        decision: result.decision,
        confidence: result.confidence,
        reason: result.reason,
        category: result.category || 'unknown',
        shouldInterrupt: result.isUrgent(),
        displayStatus: result.getDisplayStatus(),
      },
      recommendation: result.isUrgent() 
        ? '🚨 This message is URGENT - interrupt the driver!'
        : '🛡️ Message deflected - can wait until pit stop',
    };
  } catch (error) {
    console.error('[PitWall Rovo] Classification error:', error);
    return {
      success: false,
      error: error.message,
    };
  }
});

// =============================================================================
// ACTION 2: START FOCUS SESSION
// =============================================================================
resolver.define('startFocusSession', async ({ payload }) => {
  try {
    const user = await getCurrentUser();
    const userId = user.accountId;
    const { issueKey, notes } = payload || {};
    
    console.log('[PitWall Rovo] 🚦 Starting focus session for:', userId);
    
    // Check if already in session
    const currentState = await getFlowState(userId);
    if (currentState?.session?.isActive) {
      return {
        success: false,
        message: '⚠️ You already have an active focus session! Use "End Session" first.',
        currentDuration: currentState.session.duration || 0,
      };
    }
    
    // Start new session
    const now = Date.now();
    const newState = {
      session: {
        isActive: true,
        startTime: now,
        lastActivity: now,
        duration: 0,
        issueKey: issueKey || null,
        notes: notes || null,
        startedVia: 'rovo-agent',
      },
    };
    
    await saveFlowState(userId, newState);
    
    return {
      success: true,
      message: `🚦 LIGHTS OUT! Focus session started for ${user.displayName}`,
      session: {
        startTime: new Date(now).toISOString(),
        issueKey: issueKey || 'Not specified',
      },
      tips: [
        '🏎️ Stay focused on your current task',
        '🛡️ Non-urgent notifications will be deflected',
        '⏱️ You\'ll reach deep focus in ~2 minutes',
      ],
    };
  } catch (error) {
    console.error('[PitWall Rovo] Start session error:', error);
    return { success: false, error: error.message };
  }
});

// =============================================================================
// ACTION 3: END FOCUS SESSION
// =============================================================================
resolver.define('endFocusSession', async ({ payload }) => {
  try {
    const user = await getCurrentUser();
    const userId = user.accountId;
    
    console.log('[PitWall Rovo] 🏁 Ending focus session for:', userId);
    
    const currentState = await getFlowState(userId);
    
    if (!currentState?.session?.isActive) {
      return {
        success: false,
        message: '⚠️ No active focus session to end.',
      };
    }
    
    const session = currentState.session;
    const endTime = Date.now();
    const duration = Math.floor((endTime - session.startTime) / 1000 / 60);
    
    // Save completed session to history
    const completedSession = {
      ...session,
      endTime: endTime,
      duration: duration,
      isActive: false,
      endedVia: 'rovo-agent',
    };
    
    const sessions = await getFlowSessions(userId);
    sessions.push(completedSession);
    await saveFlowSessions(userId, sessions);
    
    // Update daily metrics
    const metrics = await getDailyMetrics(userId);
    const todayMetrics = metrics?.date === getToday() ? metrics : { date: getToday(), totalFlowTime: 0, sessions: 0 };
    todayMetrics.totalFlowTime += duration;
    todayMetrics.sessions = (todayMetrics.sessions || 0) + 1;
    await saveDailyMetrics(userId, todayMetrics);
    
    // Clear current session
    await saveFlowState(userId, {
      session: {
        isActive: false,
        startTime: null,
        lastActivity: null,
        duration: 0,
      },
    });
    
    // Get blocked notifications count
    const blocked = await getBlockedNotifications(userId);
    const deflectedCount = blocked.length;
    const timeSaved = deflectedCount * 23; // 23 min per context switch
    
    return {
      success: true,
      message: `🏁 CHEQUERED FLAG! Great session, ${user.displayName}!`,
      summary: {
        duration: `${duration} minutes`,
        deflectedNotifications: deflectedCount,
        timeSaved: `${timeSaved} minutes`,
        dollarValue: `$${Math.round((timeSaved / 60) * 60)}`,
        reachedDeepFocus: duration >= 2,
      },
      raceEngineerNote: duration >= 30 
        ? '🏆 Incredible stint! That\'s championship-winning focus!'
        : duration >= 15 
          ? '👏 Solid lap times! Keep building that consistency.'
          : '💪 Good start! Longer sessions will boost your performance.',
    };
  } catch (error) {
    console.error('[PitWall Rovo] End session error:', error);
    return { success: false, error: error.message };
  }
});

// =============================================================================
// ACTION 4: GET FLOW ANALYTICS
// =============================================================================
resolver.define('getFlowAnalytics', async ({ payload }) => {
  try {
    const user = await getCurrentUser();
    const userId = user.accountId;
    const { period = 'today' } = payload || {};
    
    console.log('[PitWall Rovo] 📊 Getting analytics for:', userId);
    
    const currentState = await getFlowState(userId);
    const metrics = await getDailyMetrics(userId);
    const blocked = await getBlockedNotifications(userId);
    const sessions = await getFlowSessions(userId);
    
    // Current session info
    const isInFlow = currentState?.session?.isActive && (currentState.session.duration >= 2);
    const currentDuration = currentState?.session?.duration || 0;
    
    // Calculate stats
    const totalFlowTime = metrics?.totalFlowTime || 0;
    const deflectedCount = blocked.length;
    const timeSaved = deflectedCount * 23;
    const sessionsCount = sessions.length;
    const avgSessionLength = sessionsCount > 0 
      ? Math.round(sessions.reduce((sum, s) => sum + (s.duration || 0), 0) / sessionsCount)
      : 0;
    
    // Flow percentage (target: 35% of 8hr workday = 168 min)
    const flowPercentage = Math.round((totalFlowTime / 168) * 100);
    
    return {
      success: true,
      analytics: {
        currentStatus: isInFlow ? '🟢 In Deep Focus' : currentDuration > 0 ? '🟡 Building Flow' : '🔴 Idle',
        currentSessionDuration: `${currentDuration} minutes`,
        
        todayStats: {
          totalFlowTime: `${totalFlowTime} minutes`,
          flowTimeFormatted: formatDuration(totalFlowTime),
          sessionsCompleted: sessionsCount,
          avgSessionLength: `${avgSessionLength} minutes`,
          deflectedNotifications: deflectedCount,
          timeSaved: `${timeSaved} minutes`,
          dollarValue: `$${Math.round((timeSaved / 60) * 60)}`,
          flowPercentage: `${flowPercentage}%`,
        },
        
        performanceRating: flowPercentage >= 35 
          ? '🏆 Championship Form!'
          : flowPercentage >= 20 
            ? '👍 Points Position'
            : '🔧 Need More Track Time',
            
        recommendation: totalFlowTime < 60
          ? 'Try to get at least 2 more focus sessions today!'
          : totalFlowTime < 120
            ? 'Good progress! One more solid session will hit your target.'
            : 'Outstanding! You\'re in the flow zone today!',
      },
    };
  } catch (error) {
    console.error('[PitWall Rovo] Analytics error:', error);
    return { success: false, error: error.message };
  }
});

// =============================================================================
// ACTION 5: GET CURRENT FLOW STATE
// =============================================================================
resolver.define('getFlowState', async ({ payload }) => {
  try {
    const user = await getCurrentUser();
    const userId = user.accountId;
    
    const currentState = await getFlowState(userId);
    const isActive = currentState?.session?.isActive || false;
    const duration = currentState?.session?.duration || 0;
    const isInDeepFlow = isActive && duration >= 2;
    
    return {
      success: true,
      flowState: {
        isSessionActive: isActive,
        isInDeepFlow: isInDeepFlow,
        duration: duration,
        status: isInDeepFlow ? 'deep-focus' : isActive ? 'building' : 'idle',
        statusEmoji: isInDeepFlow ? '🟢' : isActive ? '🟡' : '🔴',
        statusText: isInDeepFlow 
          ? 'In Deep Focus - notifications blocked'
          : isActive 
            ? `Building flow (${2 - duration} min to protection)`
            : 'Ready to focus',
        startTime: currentState?.session?.startTime 
          ? new Date(currentState.session.startTime).toISOString() 
          : null,
        issueKey: currentState?.session?.issueKey || null,
      },
      recommendation: !isActive 
        ? 'Say "Start focus session" to begin protecting your flow!'
        : isInDeepFlow
          ? 'You\'re protected! Stay in the zone.'
          : 'Keep going! Deep focus protection activating soon.',
    };
  } catch (error) {
    console.error('[PitWall Rovo] Get flow state error:', error);
    return { success: false, error: error.message };
  }
});

// =============================================================================
// ACTION 6: DEFER NOTIFICATION
// =============================================================================
resolver.define('deferNotification', async ({ payload }) => {
  try {
    const user = await getCurrentUser();
    const userId = user.accountId;
    const { message, reason } = payload || {};
    
    console.log('[PitWall Rovo] 📦 Deferring notification');
    
    // Get deferred queue from storage
    const deferredKey = `defer:${shortId(userId)}`;
    const deferred = await storage.get(deferredKey) || [];
    
    deferred.push({
      message: message || 'No message provided',
      reason: reason || 'Deferred during focus session',
      deferredAt: new Date().toISOString(),
      status: 'pending',
    });
    
    await storage.set(deferredKey, deferred);
    
    return {
      success: true,
      message: '📦 Notification added to pit stop queue',
      queueLength: deferred.length,
      tip: 'You\'ll see all deferred notifications when you end your session.',
    };
  } catch (error) {
    console.error('[PitWall Rovo] Defer error:', error);
    return { success: false, error: error.message };
  }
});

// =============================================================================
// ACTION 7: GET DEFERRED NOTIFICATIONS
// =============================================================================
resolver.define('getDeferredNotifications', async ({ payload }) => {
  try {
    const user = await getCurrentUser();
    const userId = user.accountId;
    
    const deferredKey = `defer:${shortId(userId)}`;
    const deferred = await storage.get(deferredKey) || [];
    
    if (deferred.length === 0) {
      return {
        success: true,
        message: '✨ Your queue is empty! No deferred notifications.',
        notifications: [],
      };
    }
    
    return {
      success: true,
      message: `📬 You have ${deferred.length} deferred notification(s)`,
      notifications: deferred,
      tip: 'Review these during your next break.',
    };
  } catch (error) {
    console.error('[PitWall Rovo] Get deferred error:', error);
    return { success: false, error: error.message };
  }
});

// =============================================================================
// ACTION 8: CLEAR DEFERRED NOTIFICATIONS
// =============================================================================
resolver.define('clearDeferredNotifications', async ({ payload }) => {
  try {
    const user = await getCurrentUser();
    const userId = user.accountId;
    
    const deferredKey = `defer:${shortId(userId)}`;
    await storage.delete(deferredKey);
    
    return {
      success: true,
      message: '🧹 Deferred notifications cleared!',
    };
  } catch (error) {
    console.error('[PitWall Rovo] Clear deferred error:', error);
    return { success: false, error: error.message };
  }
});

// =============================================================================
// ACTION 9: SUGGEST FOCUS TIME
// =============================================================================
resolver.define('suggestFocusTime', async ({ payload }) => {
  try {
    const user = await getCurrentUser();
    const userId = user.accountId;
    
    // Get historical sessions to analyze patterns
    const sessions = await getFlowSessions(userId);
    
    // Simple analysis - in production, could use ML
    const hour = new Date().getHours();
    
    let suggestion;
    if (hour < 10) {
      suggestion = {
        bestTime: 'Now! Morning (9-11am)',
        reason: 'Morning hours typically have fewer interruptions',
        confidence: 0.85,
      };
    } else if (hour < 12) {
      suggestion = {
        bestTime: 'Now or after lunch (1-3pm)',
        reason: 'Pre-lunch focus is powerful, or try the afternoon lull',
        confidence: 0.75,
      };
    } else if (hour < 15) {
      suggestion = {
        bestTime: 'Now! Early afternoon',
        reason: 'Post-lunch period before end-of-day meetings',
        confidence: 0.70,
      };
    } else {
      suggestion = {
        bestTime: 'Tomorrow morning (9-11am)',
        reason: 'Late afternoon has higher interruption rates',
        confidence: 0.60,
      };
    }
    
    return {
      success: true,
      suggestion: suggestion,
      tip: 'Block 90-minute focus periods in your calendar for best results!',
      historicalData: {
        totalSessions: sessions.length,
        avgDuration: sessions.length > 0 
          ? Math.round(sessions.reduce((sum, s) => sum + (s.duration || 0), 0) / sessions.length)
          : 0,
      },
    };
  } catch (error) {
    console.error('[PitWall Rovo] Suggest time error:', error);
    return { success: false, error: error.message };
  }
});

// =============================================================================
// ACTION 10: SAVE CONTEXT (with issue details)
// =============================================================================
resolver.define('saveWorkContext', async ({ payload }) => {
  try {
    const user = await getCurrentUser();
    const userId = user.accountId;
    const { issueKey, notes } = payload || {};
    
    console.log('[PitWall Rovo] 💾 Saving context');
    
    // Get current flow state
    const flowState = await getFlowState(userId);
    
    // Auto-fetch issue details if issueKey provided
    let issueDetails = null;
    let recentComments = [];
    
    if (issueKey) {
      try {
        const issue = await getJiraIssue(issueKey);
        issueDetails = {
          key: issueKey,
          summary: issue.fields?.summary || '',
          status: issue.fields?.status?.name || '',
          priority: issue.fields?.priority?.name || '',
        };
        recentComments = await getIssueComments(issueKey, 3);
      } catch (err) {
        console.log('[PitWall Rovo] Could not fetch issue:', err.message);
      }
    }
    
    const contextData = {
      savedAt: new Date().toISOString(),
      flowDuration: flowState?.session?.duration || 0,
      issueKey: issueKey || null,
      notes: notes || '',
      issueDetails,
      recentComments,
    };
    
    await saveContext(userId, contextData);
    
    return {
      success: true,
      message: '💾 Context saved! I\'ll remember where you left off.',
      captured: {
        issueKey: issueKey || 'None',
        hasNotes: !!notes,
        commentsCaptures: recentComments.length,
      },
    };
  } catch (error) {
    console.error('[PitWall Rovo] Save context error:', error);
    return { success: false, error: error.message };
  }
});

// =============================================================================
// ACTION 11: RESTORE CONTEXT
// =============================================================================
resolver.define('restoreWorkContext', async ({ payload }) => {
  try {
    const user = await getCurrentUser();
    const userId = user.accountId;
    
    const savedData = await getSavedContext(userId);
    
    if (!savedData) {
      return {
        success: true,
        hasContext: false,
        message: '📭 No saved context found. Start fresh!',
      };
    }
    
    // Clear after restore
    await clearSavedContext(userId);
    
    return {
      success: true,
      hasContext: true,
      context: savedData,
      message: '🔄 Context restored! Here\'s where you left off:',
      summary: {
        savedAt: savedData.savedAt,
        issueKey: savedData.issueKey || 'None',
        notes: savedData.notes || 'No notes',
        previousFlowDuration: `${savedData.flowDuration || 0} minutes`,
      },
      timeSaved: '~23 minutes (avoided context switch)',
    };
  } catch (error) {
    console.error('[PitWall Rovo] Restore context error:', error);
    return { success: false, error: error.message };
  }
});

// Export all resolvers
export const rovoAgentResolver = resolver.getDefinitions();
