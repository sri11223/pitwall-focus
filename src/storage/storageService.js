/**
 * PitWall Focus - Forge Storage Layer
 * 
 * Abstraction over Forge Storage API with schemas and CRUD operations.
 * Provides type-safe data access for all app entities.
 */

import { storage } from '@forge/api';
import { STORAGE_KEYS, DEFAULTS } from '../utils/constants.js';
import { getToday } from '../utils/timeUtils.js';
import { StorageError } from '../utils/errors.js';

// =============================================================================
// GENERIC STORAGE OPERATIONS
// =============================================================================

/**
 * Get value from storage with error handling
 * @param {string} key - Storage key
 * @param {any} defaultValue - Default value if not found
 * @returns {Promise<any>} Stored value or default
 */
async function get(key, defaultValue = null) {
  try {
    const value = await storage.get(key);
    return value ?? defaultValue;
  } catch (error) {
    console.error(`[PitWall Storage] Get failed for ${key}:`, error);
    throw new StorageError('read', `Failed to read ${key}`, { key, error: error.message });
  }
}

/**
 * Set value in storage with error handling
 * @param {string} key - Storage key
 * @param {any} value - Value to store
 * @returns {Promise<boolean>} - true if successful
 */
async function set(key, value) {
  try {
    // Validate key length (Forge limit is 100 chars)
    if (key.length > 100) {
      console.error(`[PitWall Storage] Key too long (${key.length} chars): ${key}`);
      throw new Error(`Storage key exceeds 100 character limit: ${key.length} chars`);
    }
    await storage.set(key, value);
    console.log(`[PitWall Storage] ✅ Saved: ${key}`);
    return true;
  } catch (error) {
    console.error(`[PitWall Storage] Set failed for ${key}:`, error.message);
    // Don't throw - return false to indicate failure
    return false;
  }
}

/**
 * Delete value from storage
 * @param {string} key - Storage key
 * @returns {Promise<void>}
 */
async function remove(key) {
  try {
    await storage.delete(key);
  } catch (error) {
    console.error(`[PitWall Storage] Delete failed for ${key}:`, error.message);
    // Don't throw on delete failures
  }
}

// =============================================================================
// FLOW SESSION STORAGE
// =============================================================================

/**
 * Get current flow state for a user (optionally per-issue)
 * @param {string} userId - User ID
 * @param {string} issueKey - Optional issue key for per-issue state
 * @returns {Promise<Object|null>} Flow state or null
 */
export async function getFlowState(userId, issueKey = null) {
  const key = STORAGE_KEYS.flowState(userId, issueKey);
  return await get(key, null);
}

/**
 * Save current flow state for a user (optionally per-issue)
 * @param {string} userId - User ID
 * @param {Object} state - Flow state to save
 * @param {string} issueKey - Optional issue key for per-issue state
 * @returns {Promise<void>}
 */
export async function saveFlowState(userId, state, issueKey = null) {
  const key = STORAGE_KEYS.flowState(userId, issueKey);
  await set(key, state);
}

/**
 * Get flow sessions for a user on a specific date
 * @param {string} userId - User ID
 * @param {string} date - Date in YYYY-MM-DD format (default: today)
 * @returns {Promise<Array>} Array of flow sessions
 */
export async function getFlowSessions(userId, date = getToday()) {
  const key = STORAGE_KEYS.flowSessions(userId, date);
  return await get(key, []);
}

/**
 * Check if user has ANY active flow session (checks both global and issue-specific)
 * Used by event handlers to determine if notifications should be blocked
 * @param {string} userId - User ID
 * @param {string} eventIssueKey - The issue key from the event (optional)
 * @returns {Promise<{isActive: boolean, flowState: Object|null}>}
 */
export async function hasActiveFlowSession(userId, eventIssueKey = null) {
  // First check if there's an active session on the specific issue
  if (eventIssueKey) {
    const issueState = await getFlowState(userId, eventIssueKey);
    if (issueState?.session?.isActive) {
      return { isActive: true, flowState: issueState };
    }
  }
  
  // Check global flow state (legacy/fallback)
  const globalState = await getFlowState(userId);
  if (globalState?.session?.isActive) {
    return { isActive: true, flowState: globalState };
  }
  
  // Check today's sessions to find any active one
  const sessions = await getFlowSessions(userId);
  const activeSession = sessions.find(s => s.isActive && !s.endTime);
  if (activeSession) {
    return { 
      isActive: true, 
      flowState: { session: activeSession } 
    };
  }
  
  return { isActive: false, flowState: null };
}

/**
 * Save flow sessions for a user on a specific date
 * @param {string} userId - User ID
 * @param {Array} sessions - Array of flow sessions
 * @param {string} date - Date in YYYY-MM-DD format (default: today)
 * @returns {Promise<void>}
 */
export async function saveFlowSessions(userId, sessions, date = getToday()) {
  const key = STORAGE_KEYS.flowSessions(userId, date);
  await set(key, sessions);
}

/**
 * Add a flow session to today's sessions
 * @param {string} userId - User ID
 * @param {Object} session - Session to add
 * @returns {Promise<void>}
 */
export async function addFlowSession(userId, session) {
  const sessions = await getFlowSessions(userId);
  sessions.push(session);
  await saveFlowSessions(userId, sessions);
}

// =============================================================================
// NOTIFICATION STORAGE
// =============================================================================

/**
 * Get blocked notifications for a user on a date
 * @param {string} userId - User ID
 * @param {string} date - Date (default: today)
 * @returns {Promise<Array>} Array of blocked notifications
 */
export async function getBlockedNotifications(userId, date = getToday()) {
  const key = STORAGE_KEYS.blockedNotifications(userId, date);
  return await get(key, []);
}

/**
 * Save blocked notifications
 * @param {string} userId - User ID
 * @param {Array} notifications - Array of notifications
 * @param {string} date - Date (default: today)
 * @returns {Promise<void>}
 */
export async function saveBlockedNotifications(userId, notifications, date = getToday()) {
  const key = STORAGE_KEYS.blockedNotifications(userId, date);
  await set(key, notifications);
}

/**
 * Add a blocked notification
 * @param {string} userId - User ID
 * @param {Object} notification - Notification to add
 * @returns {Promise<void>}
 */
export async function addBlockedNotification(userId, notification) {
  const notifications = await getBlockedNotifications(userId);
  notifications.push(notification);
  await saveBlockedNotifications(userId, notifications);
}

/**
 * Get urgent (delivered) notifications for a user on a date
 * @param {string} userId - User ID
 * @param {string} date - Date (default: today)
 * @returns {Promise<Array>} Array of urgent notifications
 */
export async function getUrgentNotifications(userId, date = getToday()) {
  const key = STORAGE_KEYS.urgentNotifications(userId, date);
  return await get(key, []);
}

/**
 * Add an urgent notification
 * @param {string} userId - User ID
 * @param {Object} notification - Notification to add
 * @returns {Promise<void>}
 */
export async function addUrgentNotification(userId, notification) {
  const date = getToday();
  const notifications = await getUrgentNotifications(userId, date);
  notifications.push(notification);
  const key = STORAGE_KEYS.urgentNotifications(userId, date);
  await set(key, notifications);
}

// =============================================================================
// CONTEXT STORAGE - Multi-Issue Support
// =============================================================================

/**
 * Get saved context for a user (optionally for a specific issue)
 * @param {string} userId - User ID
 * @param {string} issueKey - Optional issue key for per-issue context
 * @returns {Promise<Object|null>} Saved context or null
 */
export async function getSavedContext(userId, issueKey = null) {
  const key = STORAGE_KEYS.savedContext(userId, issueKey);
  return await get(key, null);
}

/**
 * Save context for a user (optionally for a specific issue)
 * @param {string} userId - User ID
 * @param {Object} context - Context to save
 * @param {string} issueKey - Optional issue key for per-issue context
 * @returns {Promise<void>}
 */
export async function saveContext(userId, context, issueKey = null) {
  const key = STORAGE_KEYS.savedContext(userId, issueKey);
  await set(key, context);
}

/**
 * Clear saved context for a user (optionally for a specific issue)
 * @param {string} userId - User ID
 * @param {string} issueKey - Optional issue key for per-issue context
 * @returns {Promise<void>}
 */
export async function clearSavedContext(userId, issueKey = null) {
  const key = STORAGE_KEYS.savedContext(userId, issueKey);
  await remove(key);
}

// =============================================================================
// USER PREFERENCES STORAGE
// =============================================================================

/**
 * Get user preferences
 * @param {string} userId - User ID
 * @returns {Promise<Object>} User preferences
 */
export async function getUserPreferences(userId) {
  const key = STORAGE_KEYS.userPreferences(userId);
  return await get(key, DEFAULTS.userPreferences);
}

/**
 * Save user preferences
 * @param {string} userId - User ID
 * @param {Object} preferences - Preferences to save
 * @returns {Promise<void>}
 */
export async function saveUserPreferences(userId, preferences) {
  const key = STORAGE_KEYS.userPreferences(userId);
  const current = await getUserPreferences(userId);
  await set(key, { ...current, ...preferences });
}

// =============================================================================
// METRICS STORAGE
// =============================================================================

/**
 * Get daily metrics for a user
 * @param {string} userId - User ID
 * @param {string} date - Date (default: today)
 * @returns {Promise<Object>} Daily metrics
 */
export async function getDailyMetrics(userId, date = getToday()) {
  const key = STORAGE_KEYS.dailyMetrics(userId, date);
  return await get(key, DEFAULTS.dailyMetrics);
}

/**
 * Save daily metrics for a user
 * @param {string} userId - User ID
 * @param {Object} metrics - Metrics to save
 * @param {string} date - Date (default: today)
 * @returns {Promise<void>}
 */
export async function saveDailyMetrics(userId, metrics, date = getToday()) {
  const key = STORAGE_KEYS.dailyMetrics(userId, date);
  await set(key, metrics);
}

/**
 * Update daily metrics (merge with existing)
 * @param {string} userId - User ID
 * @param {Object} updates - Metrics updates
 * @returns {Promise<Object>} Updated metrics
 */
export async function updateDailyMetrics(userId, updates) {
  const current = await getDailyMetrics(userId);
  const updated = { ...current, ...updates };
  await saveDailyMetrics(userId, updated);
  return updated;
}

/**
 * Get metrics for multiple days (for trends)
 * @param {string} userId - User ID
 * @param {number} days - Number of days to fetch
 * @returns {Promise<Array>} Array of daily metrics
 */
export async function getMetricsHistory(userId, days = 7) {
  const metrics = [];
  
  for (let i = 0; i < days; i++) {
    const date = new Date();
    date.setDate(date.getDate() - i);
    const dateStr = date.toISOString().split('T')[0];
    
    const dayMetrics = await getDailyMetrics(userId, dateStr);
    metrics.push({
      date: dateStr,
      ...dayMetrics,
    });
  }
  
  return metrics.reverse(); // Oldest first
}

// =============================================================================
// TEAM METRICS STORAGE
// =============================================================================

/**
 * Get team metrics for a date
 * @param {string} date - Date (default: today)
 * @returns {Promise<Object>} Team metrics
 */
export async function getTeamMetrics(date = getToday()) {
  const key = STORAGE_KEYS.teamMetrics(date);
  return await get(key, {
    members: [],
    totalFlowTime: 0,
    totalBlocked: 0,
    totalTimeSaved: 0,
  });
}

/**
 * Update team metrics with a user's data
 * @param {string} userId - User ID
 * @param {Object} userMetrics - User's metrics
 * @returns {Promise<void>}
 */
export async function updateTeamMetrics(userId, userMetrics) {
  const date = getToday();
  const team = await getTeamMetrics(date);
  
  // Update or add user entry
  const existingIndex = team.members.findIndex(m => m.userId === userId);
  const memberData = {
    userId,
    ...userMetrics,
    updatedAt: new Date().toISOString(),
  };
  
  if (existingIndex >= 0) {
    team.members[existingIndex] = memberData;
  } else {
    team.members.push(memberData);
  }
  
  // Recalculate totals
  team.totalFlowTime = team.members.reduce((sum, m) => sum + (m.totalFlowTime || 0), 0);
  team.totalBlocked = team.members.reduce((sum, m) => sum + (m.blockedCount || 0), 0);
  team.totalTimeSaved = team.members.reduce((sum, m) => sum + (m.timeSaved || 0), 0);
  
  const key = STORAGE_KEYS.teamMetrics(date);
  await set(key, team);
}

// =============================================================================
// UTILITY FUNCTIONS
// =============================================================================

/**
 * Initialize storage for a new user
 * @param {string} userId - User ID
 * @returns {Promise<void>}
 */
export async function initializeUserStorage(userId) {
  const prefs = await getUserPreferences(userId);
  if (!prefs.initialized) {
    await saveUserPreferences(userId, {
      ...DEFAULTS.userPreferences,
      initialized: true,
      createdAt: new Date().toISOString(),
    });
  }
}

/**
 * Get all data for a user (for export or debugging)
 * @param {string} userId - User ID
 * @returns {Promise<Object>} All user data
 */
export async function getAllUserData(userId) {
  const date = getToday();
  
  return {
    flowState: await getFlowState(userId),
    flowSessions: await getFlowSessions(userId, date),
    blockedNotifications: await getBlockedNotifications(userId, date),
    urgentNotifications: await getUrgentNotifications(userId, date),
    savedContext: await getSavedContext(userId),
    preferences: await getUserPreferences(userId),
    dailyMetrics: await getDailyMetrics(userId, date),
  };
}
