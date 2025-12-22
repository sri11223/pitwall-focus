/**
 * PitWall Focus - Notification Resolver
 * 
 * Handles notification interception, classification, and management.
 * Routes notifications based on urgency and user flow state.
 */

import { 
  processNotification, 
  Notification,
  calculateNotificationMetrics 
} from '../core/notificationManager.js';
import { classifyNotification } from '../core/aiClassifier.js';
import { 
  createContextFromState, 
  WorkspaceContext 
} from '../core/contextManager.js';
import { parseIssueEvent, getCombinedActivity } from '../utils/apiHelpers.js';
import {
  getFlowState,
  hasActiveFlowSession,
  addBlockedNotification,
  addUrgentNotification,
  saveContext,
  updateDailyMetrics,
} from '../storage/storageService.js';
import { TERMINOLOGY, METRICS_CONFIG } from '../utils/constants.js';
import { getNow } from '../utils/timeUtils.js';

/**
 * Web Trigger - Notification Handler
 * 
 * Receives webhooks for incoming notifications and processes them
 * based on user's flow state and AI classification.
 */
export async function notificationHandler(event) {
  console.log('[PitWall] 📬 Notification received');
  
  try {
    const { body } = event;
    const notificationData = typeof body === 'string' ? JSON.parse(body) : body;
    
    // Create notification object
    const notification = new Notification({
      userId: notificationData.userId,
      type: notificationData.type || 'webhook',
      content: notificationData.content || notificationData.body || '',
      summary: notificationData.summary || '',
      issueKey: notificationData.issueKey,
      issueSummary: notificationData.issueSummary,
      priority: notificationData.priority,
      sender: notificationData.sender,
      senderAccountId: notificationData.senderAccountId,
    });
    
    // Get user's flow state
    const flowState = await getFlowState(notification.userId);
    
    // Process the notification
    const result = await processNotification(notification, flowState);
    
    console.log('[PitWall] Processing result:', {
      action: result.action,
      decision: result.classification?.decision,
      flowWasActive: result.flowWasActive,
    });
    
    // Store the notification based on action
    if (result.action === 'block') {
      await addBlockedNotification(notification.userId, notification.toJSON());
      
      // Update metrics
      await updateDailyMetrics(notification.userId, {
        blockedCount: 1,
        timeSaved: METRICS_CONFIG.contextSwitchCostMinutes,
      });
      
      console.log('[PitWall] 🛡️ Notification blocked:', notification.id);
    } else if (result.action === 'deliver' && result.classification?.isUrgent()) {
      await addUrgentNotification(notification.userId, notification.toJSON());
      
      // If user was in flow, save context for quick recovery
      if (result.flowWasActive) {
        const activity = await getCombinedActivity(notification.userId, 30);
        const context = createContextFromState(
          notification.userId,
          flowState,
          activity,
          `${TERMINOLOGY.urgent}: ${notification.content.substring(0, 50)}`
        );
        await saveContext(notification.userId, context.toJSON());
        
        console.log('[PitWall] 💾 Context saved for recovery');
      }
      
      console.log('[PitWall] 🚩 RED FLAG delivered:', notification.id);
    }
    
    return {
      success: true,
      action: result.action,
      notificationId: notification.id,
      classification: result.classification?.toJSON(),
      reason: result.reason,
    };
    
  } catch (error) {
    console.error('[PitWall] Notification handler error:', error);
    return {
      success: false,
      error: error.message,
    };
  }
}

/**
 * Consumer - Jira Issue Event Handler
 * 
 * Listens to Jira issue events and converts them to notifications
 * for processing through our system.
 */
export async function issueEventHandler(event) {
  console.log('[PitWall] 📋 Issue event received:', JSON.stringify(event).substring(0, 500));
  
  try {
    // Event structure can be either:
    // 1. Direct: event.issue, event.comment (newer format)
    // 2. Wrapped: event.payload.issue, event.payload.comment (older format)
    const issue = event.issue || event.payload?.issue;
    const comment = event.comment || event.payload?.comment;
    const eventType = event.eventType;
    const mentionedAccountIds = event.mentionedAccountIds || []; // For mention events
    
    console.log('[PitWall] Event type:', eventType);
    console.log('[PitWall] Has issue:', !!issue, 'Has comment:', !!comment);
    console.log('[PitWall] Mentioned users:', mentionedAccountIds);
    
    // Get comment content if this is a comment event
    let content = '';
    let issueKey = '';
    let sender = '';
    let actorId = '';
    
    if (comment) {
      // Comment event - avi:jira:commented:issue or avi:jira:mentioned:comment
      content = typeof comment.body === 'string' ? comment.body : JSON.stringify(comment.body || '');
      issueKey = issue?.key || '';
      sender = comment.author?.displayName || 'Unknown';
      actorId = comment.author?.accountId || event.atlassianId;
      console.log('[PitWall] Comment detected from:', sender, 'content:', content.substring(0, 100));
    } else if (issue) {
      // Issue update event
      issueKey = issue.key || '';
      content = issue.fields?.summary || '';
      sender = event.atlassianId || 'Unknown';
      actorId = event.atlassianId;
      console.log('[PitWall] Issue update detected:', issueKey);
    } else {
      console.log('[PitWall] Unknown event format - no issue or comment found, skipping');
      return { success: true, skipped: true, reason: 'Unknown event format' };
    }
    
    // Get the user who should receive this notification
    // For mentions: use mentioned users
    // For comments/updates: use assignee > reporter
    let targetUserIds = [];
    
    if (mentionedAccountIds && mentionedAccountIds.length > 0) {
      // For mention events, target the mentioned users
      targetUserIds = mentionedAccountIds.filter(id => id !== actorId); // Exclude self-mentions
      console.log('[PitWall] Mention event - targeting mentioned users:', targetUserIds);
    } else {
      // For regular events, use assignee or reporter
      const assigneeId = issue?.fields?.assignee?.accountId;
      const reporterId = issue?.fields?.reporter?.accountId;
      
      // Don't process if the actor is the same as assignee (self-triggered)
      if (actorId && actorId === assigneeId) {
        console.log('[PitWall] Self-triggered event (actor is assignee), skipping');
        return { success: true, skipped: true, reason: 'Self-triggered' };
      }
      
      const targetUserId = assigneeId || reporterId;
      if (targetUserId) {
        targetUserIds = [targetUserId];
      }
    }
    
    if (targetUserIds.length === 0) {
      console.log('[PitWall] No target users found, skipping');
      return { success: true, skipped: true, reason: 'No target user' };
    }
    
    // Process for each target user
    let blockedCount = 0;
    for (const targetUserId of targetUserIds) {
      console.log('[PitWall] Processing notification for user:', targetUserId);
    
    // Create notification object
      // Create notification object
      const notification = new Notification({
        userId: targetUserId,
        type: comment ? 'comment' : 'issue_update',
        content: content,
        issueKey: issueKey,
        sender: sender,
        senderAccountId: actorId,
      });
      
      // Get user's flow state - check ANY active session (global or per-issue)
      const { isActive: hasActiveSession, flowState } = await hasActiveFlowSession(targetUserId, issueKey);
      
      // Calculate duration dynamically from startTime
      const sessionStartTime = flowState?.session?.startTime;
      const sessionDuration = sessionStartTime 
        ? Math.floor((Date.now() - sessionStartTime) / 1000 / 60) // minutes
        : flowState?.session?.duration || 0;
      
      console.log('[PitWall] User flow state:', hasActiveSession ? 'HAS ACTIVE SESSION' : 'NO SESSION', 
                  'Duration:', sessionDuration, 'min, Protected:', hasActiveSession ? 'YES' : 'NO');
      
      // If user has ANY active focus session, block non-urgent notifications
      if (hasActiveSession) {
        console.log('[PitWall] 🛡️ User is in focus mode - blocking notification');
        
        await addBlockedNotification(targetUserId, {
          ...notification.toJSON(),
          blockedAt: new Date().toISOString(),
          sessionDuration: sessionDuration,
          classification: {
            decision: 'defer',
            confidence: 0.9,
            urgency: 0.2,
            reason: 'User in focus mode - non-urgent notification blocked',
          },
        });
        console.log('[PitWall] 🛡️ Notification BLOCKED and saved for user:', targetUserId);
        blockedCount++;
      } else {
        // Process the notification through AI classifier (for non-focus mode)
        const result = await processNotification(notification, flowState);
        console.log('[PitWall] Classification result:', result.action, result.classification?.decision);
        
        // Store based on result
        if (result.action === 'block') {
          await addBlockedNotification(targetUserId, {
            ...notification.toJSON(),
            blockedAt: new Date().toISOString(),
            classification: result.classification?.toJSON(),
          });
          console.log('[PitWall] 🛡️ Notification BLOCKED and saved');
          blockedCount++;
        } else if (result.classification?.isUrgent()) {
          await addUrgentNotification(targetUserId, {
            ...notification.toJSON(),
            deliveredAt: new Date().toISOString(),
            classification: result.classification?.toJSON(),
          });
          console.log('[PitWall] 🚩 URGENT notification delivered');
        }
      }
    }
    
    return {
      success: true,
      action: blockedCount > 0 ? 'block' : 'allow',
      issueKey: issueKey,
      blockedCount: blockedCount,
      targetUserCount: targetUserIds.length,
    };
    
  } catch (error) {
    console.error('[PitWall] Issue event handler error:', error);
    return {
      success: false,
      error: error.message,
    };
  }
}

/**
 * Function - Classify Notification
 * 
 * Direct classification without full processing.
 * Useful for testing and manual classification.
 */
export async function classifyNotificationResolver(payload) {
  console.log('[PitWall] 🤖 Classifying notification');
  
  try {
    const { content, issueKey, priority, sender } = payload;
    
    const notification = {
      content,
      issueKey,
      priority,
      sender,
    };
    
    const result = await classifyNotification(notification);
    
    return {
      success: true,
      classification: result.toJSON(),
      isUrgent: result.isUrgent(),
      displayStatus: result.getDisplayStatus(),
    };
    
  } catch (error) {
    console.error('[PitWall] Classification error:', error);
    return {
      success: false,
      error: error.message,
    };
  }
}

/**
 * Test classification with sample notifications
 * For demo purposes
 */
export async function testClassification() {
  const testCases = [
    {
      content: 'Production server is down! Users cannot login.',
      priority: 'Highest',
      expected: 'URGENT',
    },
    {
      content: 'Thanks for the code review!',
      priority: 'Low',
      expected: 'DEFERRABLE',
    },
    {
      content: 'Security vulnerability detected in auth module',
      priority: 'Critical',
      expected: 'URGENT',
    },
    {
      content: 'Updated the documentation with latest changes',
      priority: 'Medium',
      expected: 'DEFERRABLE',
    },
    {
      content: 'Critical blocker: Cannot deploy to production',
      priority: 'Blocker',
      expected: 'URGENT',
    },
  ];
  
  const results = [];
  
  for (const testCase of testCases) {
    const classification = await classifyNotification({
      content: testCase.content,
      priority: testCase.priority,
    });
    
    results.push({
      content: testCase.content.substring(0, 50),
      expected: testCase.expected,
      actual: classification.decision,
      correct: classification.decision === testCase.expected,
      confidence: classification.confidence,
      method: classification.method,
    });
  }
  
  return {
    total: results.length,
    correct: results.filter(r => r.correct).length,
    results,
  };
}
