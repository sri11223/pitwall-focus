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
    const { payload, context } = event;
    
    // Log the full event structure for debugging
    console.log('[PitWall] Event type:', event.eventType);
    console.log('[PitWall] Context:', JSON.stringify(context || {}).substring(0, 200));
    
    // Get comment content if this is a comment event
    let content = '';
    let issueKey = '';
    let sender = '';
    
    if (payload?.comment) {
      // Comment event
      content = payload.comment.body || '';
      issueKey = payload.issue?.key || '';
      sender = payload.comment.author?.displayName || 'Unknown';
      console.log('[PitWall] Comment detected:', content.substring(0, 100));
    } else if (payload?.issue) {
      // Issue update event
      issueKey = payload.issue.key || '';
      content = payload.issue.fields?.summary || '';
      sender = payload.user?.displayName || 'Unknown';
      console.log('[PitWall] Issue update detected:', issueKey);
    } else {
      console.log('[PitWall] Unknown event format, skipping');
      return { success: true, skipped: true, reason: 'Unknown event format' };
    }
    
    // Get the user who should receive this notification
    // Priority: assignee > reporter > event actor
    const assigneeId = payload?.issue?.fields?.assignee?.accountId;
    const reporterId = payload?.issue?.fields?.reporter?.accountId;
    const actorId = payload?.user?.accountId || payload?.comment?.author?.accountId;
    
    // Don't process if the actor is the same as assignee (self-triggered)
    if (actorId && actorId === assigneeId) {
      console.log('[PitWall] Self-triggered event, skipping');
      return { success: true, skipped: true, reason: 'Self-triggered' };
    }
    
    // Get the target user (who should be notified)
    const targetUserId = assigneeId || reporterId;
    
    if (!targetUserId) {
      console.log('[PitWall] No target user found, skipping');
      return { success: true, skipped: true, reason: 'No target user' };
    }
    
    console.log('[PitWall] Processing notification for user:', targetUserId);
    
    // Create notification object
    const notification = new Notification({
      userId: targetUserId,
      type: payload.comment ? 'comment' : 'issue_update',
      content: content,
      issueKey: issueKey,
      sender: sender,
      senderAccountId: actorId,
    });
    
    // Get user's flow state
    const flowState = await getFlowState(targetUserId);
    const isInFlow = flowState?.session?.isActive && (flowState?.session?.duration >= 2);
    
    console.log('[PitWall] User flow state:', isInFlow ? 'IN FLOW' : 'NOT IN FLOW');
    
    // Process the notification through AI classifier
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
    } else if (result.classification?.isUrgent()) {
      await addUrgentNotification(targetUserId, {
        ...notification.toJSON(),
        deliveredAt: new Date().toISOString(),
        classification: result.classification?.toJSON(),
      });
      console.log('[PitWall] 🚩 URGENT notification delivered');
    }
    
    return {
      success: true,
      action: result.action,
      issueKey: issueKey,
      classification: result.classification?.decision,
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
