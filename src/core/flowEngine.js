/**
 * PitWall Focus - Flow Detection Engine
 * 
 * Core logic for detecting developer flow state based on
 * continuous activity across Atlassian products.
 * 
 * Like an F1 telemetry system monitoring driver performance.
 */

import { FLOW_CONFIG, TERMINOLOGY, DEFAULTS } from '../utils/constants.js';
import { getCombinedActivity } from '../utils/apiHelpers.js';
import { 
  getNow, 
  getTimestamp, 
  getDurationMinutes, 
  isWithinMinutes 
} from '../utils/timeUtils.js';
import { FlowDetectionError } from '../utils/errors.js';

/**
 * Flow Session Entity
 */
export class FlowSession {
  constructor(data = {}) {
    this.id = data.id || `flow-${getTimestamp()}`;
    this.userId = data.userId;
    this.startTime = data.startTime || getNow();
    this.endTime = data.endTime || null;
    this.duration = data.duration || 0;
    this.product = data.product || null;
    this.activityScore = data.activityScore || 0;
    this.isActive = data.isActive ?? true;
    this.interruptionCount = data.interruptionCount || 0;
  }

  /**
   * Update session with new activity
   */
  updateActivity(activityScore, product) {
    this.activityScore += activityScore;
    if (product) {
      this.product = product;
    }
    this.duration = getDurationMinutes(this.startTime);
  }

  /**
   * End the flow session
   */
  end() {
    this.endTime = getNow();
    this.duration = getDurationMinutes(this.startTime, this.endTime);
    this.isActive = false;
  }

  /**
   * Record an interruption
   */
  recordInterruption() {
    this.interruptionCount++;
  }

  /**
   * Check if session qualifies for flow protection
   */
  isQualifyingMode() {
    return this.duration >= FLOW_CONFIG.minFlowDuration;
  }

  /**
   * Get session status text (F1 terminology)
   */
  getStatusText() {
    if (!this.isActive) {
      return TERMINOLOGY.flowInactive;
    }
    if (this.isQualifyingMode()) {
      return TERMINOLOGY.flowActive;
    }
    return TERMINOLOGY.flowStarting;
  }

  /**
   * Serialize to storage format
   */
  toJSON() {
    return {
      id: this.id,
      userId: this.userId,
      startTime: this.startTime,
      endTime: this.endTime,
      duration: this.duration,
      product: this.product,
      activityScore: this.activityScore,
      isActive: this.isActive,
      interruptionCount: this.interruptionCount,
    };
  }

  /**
   * Create from storage data
   */
  static fromJSON(data) {
    return new FlowSession(data);
  }
}

/**
 * Flow State Manager
 * 
 * Manages the current flow state for a user, determining
 * when they enter and exit flow state.
 */
export class FlowStateManager {
  constructor(userId) {
    this.userId = userId;
    this.currentSession = null;
    this.lastActivityTime = null;
    this.activityHistory = [];
  }

  /**
   * Process activity update and determine flow state
   * @param {Object} activity - Activity data from API
   * @returns {Object} Flow state update
   */
  processActivity(activity) {
    const now = getTimestamp();
    const { activityScore, primaryProduct, hasActivity } = activity;

    // Record activity
    this.activityHistory.push({
      timestamp: now,
      score: activityScore,
      product: primaryProduct,
    });

    // Clean old activity history (keep last hour)
    this.activityHistory = this.activityHistory.filter(
      a => isWithinMinutes(a.timestamp, 60)
    );

    // Check for continuous activity
    const continuousActivity = this.calculateContinuousActivity();

    // Determine state transitions
    if (hasActivity && activityScore > 0) {
      this.lastActivityTime = now;

      if (!this.currentSession) {
        // Start new session
        this.currentSession = new FlowSession({
          userId: this.userId,
          product: primaryProduct,
          activityScore,
        });
        
        return {
          transition: 'STARTED',
          session: this.currentSession,
          isInFlow: false, // Not in flow yet, just started
          duration: 0,
        };
      } else {
        // Update existing session
        this.currentSession.updateActivity(activityScore, primaryProduct);
        
        const isInFlow = this.currentSession.isQualifyingMode();
        
        return {
          transition: isInFlow ? 'IN_FLOW' : 'BUILDING',
          session: this.currentSession,
          isInFlow,
          duration: this.currentSession.duration,
        };
      }
    } else {
      // No activity detected
      if (this.currentSession && this.lastActivityTime) {
        const inactiveMinutes = getDurationMinutes(this.lastActivityTime);
        
        if (inactiveMinutes >= FLOW_CONFIG.inactivityThreshold) {
          // End session due to inactivity
          const endedSession = this.currentSession;
          endedSession.end();
          this.currentSession = null;
          
          return {
            transition: 'ENDED',
            session: endedSession,
            isInFlow: false,
            duration: endedSession.duration,
          };
        }
      }
      
      return {
        transition: 'IDLE',
        session: this.currentSession,
        isInFlow: this.currentSession?.isQualifyingMode() ?? false,
        duration: this.currentSession?.duration ?? 0,
      };
    }
  }

  /**
   * Calculate continuous activity score
   * @returns {number} Continuous activity metric
   */
  calculateContinuousActivity() {
    if (this.activityHistory.length < 2) {
      return 0;
    }

    // Check for consistent activity over time
    const recentActivity = this.activityHistory.filter(
      a => isWithinMinutes(a.timestamp, FLOW_CONFIG.minFlowDuration)
    );

    // Calculate gaps between activities
    let maxGap = 0;
    for (let i = 1; i < recentActivity.length; i++) {
      const gap = getDurationMinutes(
        recentActivity[i - 1].timestamp,
        recentActivity[i].timestamp
      );
      maxGap = Math.max(maxGap, gap);
    }

    // If max gap is too large, not continuous
    if (maxGap > FLOW_CONFIG.checkInterval * 2) {
      return 0;
    }

    // Sum of activity scores
    return recentActivity.reduce((sum, a) => sum + a.score, 0);
  }

  /**
   * Force end current session (e.g., user manually exits)
   */
  endSession() {
    if (this.currentSession) {
      this.currentSession.end();
      const session = this.currentSession;
      this.currentSession = null;
      return session;
    }
    return null;
  }

  /**
   * Get current flow state summary
   */
  getFlowState() {
    if (!this.currentSession) {
      return {
        isInFlow: false,
        status: TERMINOLOGY.flowInactive,
        session: null,
        duration: 0,
      };
    }

    return {
      isInFlow: this.currentSession.isQualifyingMode(),
      status: this.currentSession.getStatusText(),
      session: this.currentSession.toJSON(),
      duration: this.currentSession.duration,
    };
  }
}

/**
 * Detect flow state for a user
 * Main entry point for flow detection
 * 
 * @param {string} userId - User's account ID
 * @param {Object} existingState - Existing flow state from storage
 * @returns {Promise<Object>} Flow state result
 */
export async function detectFlowState(userId, existingState = null) {
  try {
    // Get activity across all products
    const activity = await getCombinedActivity(userId, FLOW_CONFIG.minFlowDuration);
    
    // Create or restore state manager
    const manager = new FlowStateManager(userId);
    
    // If we have existing state, restore the session
    if (existingState?.session?.isActive) {
      manager.currentSession = FlowSession.fromJSON(existingState.session);
      manager.lastActivityTime = existingState.lastActivityTime;
    }
    
    // Process activity and get state update
    const stateUpdate = manager.processActivity(activity);
    
    return {
      userId,
      timestamp: getNow(),
      ...stateUpdate,
      activity: {
        jira: activity.jira.count,
        confluence: activity.confluence.count,
        bitbucket: activity.bitbucket.count,
        totalScore: activity.activityScore,
      },
      lastActivityTime: manager.lastActivityTime,
    };
  } catch (error) {
    console.error('[PitWall] Flow detection error:', error);
    throw new FlowDetectionError(
      `Failed to detect flow state: ${error.message}`,
      { userId }
    );
  }
}

/**
 * Check if user is currently in flow state
 * Quick check without full detection
 * 
 * @param {Object} flowState - Stored flow state
 * @returns {boolean} Whether user is in flow
 */
export function isUserInFlow(flowState) {
  if (!flowState?.session?.isActive) {
    return false;
  }
  
  // Check if session has been active long enough
  const duration = getDurationMinutes(flowState.session.startTime);
  return duration >= FLOW_CONFIG.minFlowDuration;
}

/**
 * Calculate flow metrics for a set of sessions
 * 
 * @param {Array} sessions - Array of flow sessions
 * @returns {Object} Aggregated metrics
 */
export function calculateFlowMetrics(sessions) {
  if (!sessions || sessions.length === 0) {
    return {
      totalSessions: 0,
      totalFlowTime: 0,
      averageSessionLength: 0,
      longestSession: 0,
      interruptionCount: 0,
      flowPercentage: 0,
    };
  }

  const totalFlowTime = sessions.reduce((sum, s) => sum + (s.duration || 0), 0);
  const longestSession = Math.max(...sessions.map(s => s.duration || 0));
  const interruptionCount = sessions.reduce(
    (sum, s) => sum + (s.interruptionCount || 0), 
    0
  );

  // Assume 8 hour workday for percentage
  const workdayMinutes = 8 * 60;
  const flowPercentage = Math.min(100, (totalFlowTime / workdayMinutes) * 100);

  return {
    totalSessions: sessions.length,
    totalFlowTime,
    averageSessionLength: Math.round(totalFlowTime / sessions.length),
    longestSession,
    interruptionCount,
    flowPercentage: Math.round(flowPercentage),
  };
}
