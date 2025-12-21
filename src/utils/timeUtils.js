/**
 * PitWall Focus - Time Utilities
 * 
 * Helper functions for time calculations, duration formatting,
 * and date operations used throughout the app.
 */

/**
 * Get current date in YYYY-MM-DD format
 * @returns {string} Date string
 */
export function getToday() {
  return new Date().toISOString().split('T')[0];
}

/**
 * Get current timestamp in ISO format
 * @returns {string} ISO timestamp
 */
export function getNow() {
  return new Date().toISOString();
}

/**
 * Get Unix timestamp in milliseconds
 * @returns {number} Unix timestamp
 */
export function getTimestamp() {
  return Date.now();
}

/**
 * Calculate duration between two timestamps in minutes
 * @param {string|number} start - Start time (ISO string or timestamp)
 * @param {string|number} end - End time (ISO string or timestamp)
 * @returns {number} Duration in minutes
 */
export function getDurationMinutes(start, end = Date.now()) {
  const startTime = typeof start === 'string' ? new Date(start).getTime() : start;
  const endTime = typeof end === 'string' ? new Date(end).getTime() : end;
  return Math.round((endTime - startTime) / (1000 * 60));
}

/**
 * Calculate duration between two timestamps in hours
 * @param {string|number} start - Start time
 * @param {string|number} end - End time
 * @returns {number} Duration in hours (2 decimal places)
 */
export function getDurationHours(start, end = Date.now()) {
  const minutes = getDurationMinutes(start, end);
  return Math.round((minutes / 60) * 100) / 100;
}

/**
 * Format minutes into human-readable duration
 * @param {number} minutes - Duration in minutes
 * @returns {string} Formatted duration (e.g., "2h 35m")
 */
export function formatDuration(minutes) {
  if (minutes < 1) return '< 1m';
  
  const hours = Math.floor(minutes / 60);
  const mins = Math.round(minutes % 60);
  
  if (hours === 0) return `${mins}m`;
  if (mins === 0) return `${hours}h`;
  return `${hours}h ${mins}m`;
}

/**
 * Format minutes into lap time format (MM:SS)
 * @param {number} minutes - Duration in minutes
 * @returns {string} Lap time format
 */
export function formatLapTime(minutes) {
  const totalSeconds = Math.round(minutes * 60);
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
}

/**
 * Format timestamp into time of day (HH:MM)
 * @param {string|number} timestamp - Timestamp
 * @returns {string} Time string
 */
export function formatTime(timestamp) {
  const date = new Date(timestamp);
  return date.toLocaleTimeString('en-US', { 
    hour: '2-digit', 
    minute: '2-digit',
    hour12: false 
  });
}

/**
 * Format timestamp into relative time (e.g., "5 minutes ago")
 * @param {string|number} timestamp - Timestamp
 * @returns {string} Relative time string
 */
export function formatRelativeTime(timestamp) {
  const now = Date.now();
  const time = typeof timestamp === 'string' ? new Date(timestamp).getTime() : timestamp;
  const diffMinutes = Math.round((now - time) / (1000 * 60));
  
  if (diffMinutes < 1) return 'just now';
  if (diffMinutes < 60) return `${diffMinutes}m ago`;
  
  const diffHours = Math.floor(diffMinutes / 60);
  if (diffHours < 24) return `${diffHours}h ago`;
  
  const diffDays = Math.floor(diffHours / 24);
  return `${diffDays}d ago`;
}

/**
 * Check if timestamp is within the last N minutes
 * @param {string|number} timestamp - Timestamp to check
 * @param {number} minutes - Number of minutes
 * @returns {boolean} True if within time window
 */
export function isWithinMinutes(timestamp, minutes) {
  const time = typeof timestamp === 'string' ? new Date(timestamp).getTime() : timestamp;
  const threshold = Date.now() - (minutes * 60 * 1000);
  return time >= threshold;
}

/**
 * Check if timestamp is today
 * @param {string|number} timestamp - Timestamp to check
 * @returns {boolean} True if today
 */
export function isToday(timestamp) {
  const date = new Date(timestamp);
  const today = new Date();
  return date.toDateString() === today.toDateString();
}

/**
 * Get start of day timestamp
 * @param {Date} date - Date object (default: today)
 * @returns {number} Unix timestamp for start of day
 */
export function getStartOfDay(date = new Date()) {
  const start = new Date(date);
  start.setHours(0, 0, 0, 0);
  return start.getTime();
}

/**
 * Get end of day timestamp
 * @param {Date} date - Date object (default: today)
 * @returns {number} Unix timestamp for end of day
 */
export function getEndOfDay(date = new Date()) {
  const end = new Date(date);
  end.setHours(23, 59, 59, 999);
  return end.getTime();
}

/**
 * Get date N days ago
 * @param {number} days - Number of days
 * @returns {string} Date string in YYYY-MM-DD format
 */
export function getDaysAgo(days) {
  const date = new Date();
  date.setDate(date.getDate() - days);
  return date.toISOString().split('T')[0];
}

/**
 * Get week number of the year
 * @param {Date} date - Date object
 * @returns {number} Week number (1-52)
 */
export function getWeekNumber(date = new Date()) {
  const startOfYear = new Date(date.getFullYear(), 0, 1);
  const days = Math.floor((date - startOfYear) / (24 * 60 * 60 * 1000));
  return Math.ceil((days + startOfYear.getDay() + 1) / 7);
}

/**
 * Calculate total duration from array of sessions
 * @param {Array} sessions - Array of session objects with startTime and endTime
 * @returns {number} Total duration in minutes
 */
export function calculateTotalDuration(sessions) {
  if (!sessions || sessions.length === 0) return 0;
  
  return sessions.reduce((total, session) => {
    if (session.duration) {
      return total + session.duration;
    }
    if (session.startTime && session.endTime) {
      return total + getDurationMinutes(session.startTime, session.endTime);
    }
    return total;
  }, 0);
}

/**
 * Find the longest session from array
 * @param {Array} sessions - Array of session objects
 * @returns {Object|null} Longest session or null
 */
export function findLongestSession(sessions) {
  if (!sessions || sessions.length === 0) return null;
  
  return sessions.reduce((longest, current) => {
    const currentDuration = current.duration || 0;
    const longestDuration = longest.duration || 0;
    return currentDuration > longestDuration ? current : longest;
  }, sessions[0]);
}

/**
 * Group sessions by hour for heatmap
 * @param {Array} sessions - Array of session objects
 * @returns {Object} Object with hour keys and session counts
 */
export function groupByHour(sessions) {
  const hourMap = {};
  
  for (let i = 0; i < 24; i++) {
    hourMap[i] = 0;
  }
  
  sessions.forEach(session => {
    if (session.startTime) {
      const hour = new Date(session.startTime).getHours();
      hourMap[hour]++;
    }
  });
  
  return hourMap;
}
