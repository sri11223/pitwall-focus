/**
 * PitWall Focus - Notification Manager
 * 
 * Handles the flow of notifications - intercepting, classifying,
 * blocking, and batching notifications based on user's flow state.
 * 
 * Like the Pit Wall managing radio communications during a race.
 */

import { classifyNotification, quickUrgencyCheck } from './aiClassifier.js';
import { isUserInFlow } from './flowEngine.js';
import { TERMINOLOGY, METRICS_CONFIG } from '../utils/constants.js';
import { getNow, getTimestamp } from '../utils/timeUtils.js';

/**
 * Notification Entity
 */
export class Notification {
  constructor(data) {
    this.id = data.id || `notif-${getTimestamp()}`;
    this.userId = data.userId;
    this.type = data.type || 'update';
    this.content = data.content || '';
    this.summary = data.summary || '';
    this.issueKey = data.issueKey;
    this.issueSummary = data.issueSummary || '';
    this.priority = data.priority;
    this.sender = data.sender;
    this.senderAccountId = data.senderAccountId;
    this.createdAt = data.createdAt || getNow();
    this.classification = data.classification || null;
    this.status = data.status || 'pending'; // pending, delivered, blocked, deferred
    this.deliveredAt = data.deliveredAt || null;
    this.blockedAt = data.blockedAt || null;
  }

  toJSON() {
    return {
      id: this.id,
      userId: this.userId,
      type: this.type,
      content: this.content,
      summary: this.summary,
      issueKey: this.issueKey,
      issueSummary: this.issueSummary,
      priority: this.priority,
      sender: this.sender,
      senderAccountId: this.senderAccountId,
      createdAt: this.createdAt,
      classification: this.classification,
      status: this.status,
      deliveredAt: this.deliveredAt,
      blockedAt: this.blockedAt,
    };
  }

  static fromJSON(data) {
    return new Notification(data);
  }
}

/**
 * Notification Queue
 * Manages batched/deferred notifications
 */
export class NotificationQueue {
  constructor() {
    this.queue = [];
  }

  add(notification) {
    this.queue.push(notification);
  }

  getAll() {
    return [...this.queue];
  }

  clear() {
    const items = [...this.queue];
    this.queue = [];
    return items;
  }

  count() {
    return this.queue.length;
  }

  toJSON() {
    return this.queue.map(n => n.toJSON());
  }

  static fromJSON(data) {
    const queue = new NotificationQueue();
    if (Array.isArray(data)) {
      data.forEach(n => queue.add(Notification.fromJSON(n)));
    }
    return queue;
  }
}

/**
 * Process Decision Result
 */
export class ProcessingResult {
  constructor(data) {
    this.notification = data.notification;
    this.action = data.action; // 'deliver', 'block', 'defer'
    this.classification = data.classification;
    this.reason = data.reason;
    this.flowWasActive = data.flowWasActive || false;
    this.timeSaved = data.timeSaved || 0;
  }

  toJSON() {
    return {
      notificationId: this.notification.id,
      action: this.action,
      classification: this.classification?.toJSON(),
      reason: this.reason,
      flowWasActive: this.flowWasActive,
      timeSaved: this.timeSaved,
    };
  }
}

/**
 * Process an incoming notification
 * 
 * @param {Object} notificationData - Raw notification data
 * @param {Object} flowState - Current flow state from storage
 * @returns {Promise<ProcessingResult>} Processing result
 */
export async function processNotification(notificationData, flowState) {
  const notification = notificationData instanceof Notification 
    ? notificationData 
    : new Notification(notificationData);
  
  // Check if user is in flow state
  const inFlow = isUserInFlow(flowState);
  
  // If not in flow, deliver everything immediately
  if (!inFlow) {
    notification.status = 'delivered';
    notification.deliveredAt = getNow();
    
    return new ProcessingResult({
      notification,
      action: 'deliver',
      classification: null,
      reason: 'User not in flow state - all notifications delivered',
      flowWasActive: false,
      timeSaved: 0,
    });
  }
  
  // Quick check for obvious urgency (fast path)
  if (quickUrgencyCheck(notification)) {
    // Likely urgent, but still classify to be sure
    const classification = await classifyNotification(notification);
    notification.classification = classification.toJSON();
    
    if (classification.isUrgent()) {
      notification.status = 'delivered';
      notification.deliveredAt = getNow();
      
      return new ProcessingResult({
        notification,
        action: 'deliver',
        classification,
        reason: `${TERMINOLOGY.urgent} - ${classification.reason}`,
        flowWasActive: true,
        timeSaved: 0,
      });
    }
  }
  
  // Full AI classification
  const classification = await classifyNotification(notification);
  notification.classification = classification.toJSON();
  
  if (classification.isUrgent()) {
    // Urgent notification - deliver with RED FLAG alert
    notification.status = 'delivered';
    notification.deliveredAt = getNow();
    
    return new ProcessingResult({
      notification,
      action: 'deliver',
      classification,
      reason: `${TERMINOLOGY.urgent} - ${classification.reason}`,
      flowWasActive: true,
      timeSaved: 0,
    });
  } else {
    // Deferrable - block and queue for later
    notification.status = 'blocked';
    notification.blockedAt = getNow();
    
    return new ProcessingResult({
      notification,
      action: 'block',
      classification,
      reason: `${TERMINOLOGY.blocked} - ${classification.reason}`,
      flowWasActive: true,
      timeSaved: METRICS_CONFIG.contextSwitchCostMinutes,
    });
  }
}

/**
 * Process end of flow session
 * Deliver all batched notifications
 * 
 * @param {NotificationQueue} queue - Queue of blocked notifications
 * @returns {Object} Delivery summary
 */
export function processFlowEnd(queue) {
  const notifications = queue.clear();
  const now = getNow();
  
  // Mark all as delivered
  notifications.forEach(n => {
    n.status = 'delivered';
    n.deliveredAt = now;
  });
  
  return {
    delivered: notifications,
    count: notifications.length,
    totalTimeSaved: notifications.length * METRICS_CONFIG.contextSwitchCostMinutes,
  };
}

/**
 * Calculate notification metrics
 * 
 * @param {Object} data - Metrics data with blocked and urgent arrays
 * @returns {Object} Calculated metrics
 */
export function calculateNotificationMetrics(data) {
  const { blocked = [], urgent = [] } = data;
  
  const blockedCount = blocked.length;
  const urgentCount = urgent.length;
  const totalProcessed = blockedCount + urgentCount;
  
  // Time saved = blocked notifications * 23 min each
  const timeSavedMinutes = blockedCount * METRICS_CONFIG.contextSwitchCostMinutes;
  const timeSavedHours = timeSavedMinutes / 60;
  
  // Dollar value = time saved * hourly rate
  const dollarValue = timeSavedHours * METRICS_CONFIG.developerHourlyRate;
  
  // Deflection rate
  const deflectionRate = totalProcessed > 0 
    ? Math.round((blockedCount / totalProcessed) * 100) 
    : 0;
  
  return {
    blockedCount,
    urgentCount,
    totalProcessed,
    timeSavedMinutes,
    timeSavedHours: Math.round(timeSavedHours * 10) / 10,
    dollarValue: Math.round(dollarValue),
    deflectionRate,
  };
}

/**
 * Format notification for display
 * 
 * @param {Notification} notification - Notification to format
 * @returns {Object} Display-ready notification
 */
export function formatNotificationForDisplay(notification) {
  const n = notification instanceof Notification 
    ? notification 
    : Notification.fromJSON(notification);
  
  return {
    id: n.id,
    title: n.issueKey ? `[${n.issueKey}] ${n.issueSummary}` : n.summary || 'Notification',
    content: n.content.substring(0, 200) + (n.content.length > 200 ? '...' : ''),
    sender: n.sender,
    priority: n.priority,
    status: n.status,
    statusDisplay: getStatusDisplay(n.status, n.classification),
    time: n.createdAt,
    issueKey: n.issueKey,
  };
}

/**
 * Get display text for notification status
 */
function getStatusDisplay(status, classification) {
  switch (status) {
    case 'delivered':
      if (classification?.decision === 'URGENT') {
        return { text: TERMINOLOGY.urgent, color: 'red' };
      }
      return { text: 'Delivered', color: 'green' };
    case 'blocked':
      return { text: TERMINOLOGY.blocked, color: 'yellow' };
    case 'deferred':
      return { text: TERMINOLOGY.deferred, color: 'blue' };
    default:
      return { text: 'Pending', color: 'neutral' };
  }
}
