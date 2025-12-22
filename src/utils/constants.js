/**
 * PitWall Focus - Constants & F1 Racing Terminology
 * 
 * This file centralizes all configuration values and the F1-themed
 * vocabulary used throughout the application.
 */

// =============================================================================
// F1 RACING TERMINOLOGY MAPPING
// =============================================================================
export const TERMINOLOGY = {
  // Flow States
  flowActive: '🏎️ Qualifying Mode',
  flowInactive: '🅿️ Pit Lane',
  flowProtection: '🟢 Track Clear',
  flowStarting: '🟡 Formation Lap',
  
  // Notifications
  interruption: '📻 Pit Crew Radio',
  blocked: '🛡️ Deflected',
  urgent: '🚩 RED FLAG',
  deferred: '📦 Pit Stop Queue',
  
  // Metrics
  dashboard: '📊 Pit Wall',
  focusTime: '⏱️ Lap Time',
  session: '🏁 Racing Stint',
  personalBest: '🏆 Fastest Lap',
  timeSaved: '⚡ Time Gained',
  
  // Actions
  startFlow: '🚦 Lights Out',
  endFlow: '🏁 Chequered Flag',
  pauseFlow: '🟡 Yellow Flag',
  resumeFlow: '🟢 Green Flag',
  contextSwitch: '🔧 Unplanned Pit Stop',
  
  // Status Badges
  statusActive: 'DRS Enabled',
  statusProtected: 'Track Position Secured',
  statusVulnerable: 'Under Attack',
};

// =============================================================================
// FLOW DETECTION CONFIGURATION
// =============================================================================
export const FLOW_CONFIG = {
  // Minimum continuous activity to trigger flow state (in minutes)
  minFlowDuration: 30,
  
  // Activity check interval (in minutes)
  checkInterval: 5,
  
  // Inactivity threshold to end flow (in minutes)
  inactivityThreshold: 10,
  
  // Products to monitor
  products: ['jira', 'confluence', 'bitbucket'],
  
  // Activity weight scores
  activityWeights: {
    jiraTicketView: 1,
    jiraTicketEdit: 3,
    jiraCommentAdd: 2,
    confluencePageView: 1,
    confluencePageEdit: 4,
    bitbucketCommit: 5,
    bitbucketPRCreate: 4,
    bitbucketPRReview: 3,
  },
};

// =============================================================================
// AI CLASSIFICATION CONFIGURATION
// =============================================================================
export const AI_CONFIG = {
  // Gemini model to use
  model: 'gemini-pro',
  
  // Classification categories
  categories: {
    URGENT: 'URGENT',
    DEFERRABLE: 'DEFERRABLE',
  },
  
  // Keywords that indicate urgency (fallback when AI unavailable)
  urgentKeywords: [
    'production',
    'down',
    'outage',
    'critical',
    'blocker',
    'security',
    'breach',
    'urgent',
    'emergency',
    'p0',
    'p1',
    'incident',
    'sev1',
    'sev2',
  ],
  
  // Keywords that indicate deferrable (fallback)
  deferrableKeywords: [
    'thanks',
    'thank you',
    'fyi',
    'reminder',
    'weekly',
    'newsletter',
    'optional',
    'when you have time',
  ],
  
  // Rate limiting
  maxRequestsPerMinute: 60,
  
  // Timeout for API calls (ms)
  timeout: 10000,
};

// =============================================================================
// METRICS & ROI CONFIGURATION
// =============================================================================
export const METRICS_CONFIG = {
  // Cost of context switch in minutes (research-backed)
  contextSwitchCostMinutes: 23,
  
  // Average developer hourly rate (USD)
  developerHourlyRate: 60,
  
  // Annual cost of interruptions per developer
  annualInterruptionCost: 52400,
  
  // Target flow time percentage
  targetFlowPercentage: 35,
  
  // Alert threshold for low flow time
  lowFlowAlertThreshold: 20,
};

// =============================================================================
// STORAGE KEYS
// =============================================================================
// Helper to shorten userId for storage keys (max 100 chars total)
const shortId = (userId) => {
  // Take last 12 chars of userId to keep keys short
  return userId ? userId.slice(-12) : 'unknown';
};

export const STORAGE_KEYS = {
  // Flow sessions: fs:{shortId}:{date}
  flowSessions: (userId, date) => `fs:${shortId(userId)}:${date}`,
  
  // Current flow state: flow:{shortId} (global) or flow:{shortId}:{issueKey} (per-issue)
  flowState: (userId, issueKey = null) => issueKey 
    ? `flow:${shortId(userId)}:${issueKey.slice(0, 10)}` // e.g., flow:abc123:PROJ-123
    : `flow:${shortId(userId)}`,
  
  // Blocked notifications: blk:{shortId}:{date}
  blockedNotifications: (userId, date) => `blk:${shortId(userId)}:${date}`,
  
  // Delivered urgent: urg:{shortId}:{date}
  urgentNotifications: (userId, date) => `urg:${shortId(userId)}:${date}`,
  
  // Saved context: ctx:{shortId} (global) or ctx:{shortId}:{issueKey} (per-issue)
  savedContext: (userId, issueKey = null) => issueKey 
    ? `ctx:${shortId(userId)}:${issueKey.slice(0, 15)}` // e.g., ctx:abc123:PROJ-123
    : `ctx:${shortId(userId)}`,
  
  // User preferences: prf:{shortId}
  userPreferences: (userId) => `prf:${shortId(userId)}`,
  
  // Daily metrics: met:{shortId}:{date}
  dailyMetrics: (userId, date) => `met:${shortId(userId)}:${date}`,
  
  // Team metrics: team:{date}
  teamMetrics: (date) => `team:${date}`,
  
  // Deferred notifications: defer:{shortId}
  deferredNotifications: (userId) => `defer:${shortId(userId)}`,
};

// =============================================================================
// UI THEME COLORS (Racing-inspired)
// =============================================================================
export const COLORS = {
  // Primary - Racing Green (Flow Active)
  flowActive: '#00875A',
  flowActiveLight: '#E3FCEF',
  
  // Warning - Racing Yellow (Caution)
  warning: '#FF991F',
  warningLight: '#FFFAE6',
  
  // Danger - Racing Red (Urgent/Alert)
  urgent: '#DE350B',
  urgentLight: '#FFEBE6',
  
  // Info - Racing Blue (Information)
  info: '#0052CC',
  infoLight: '#DEEBFF',
  
  // Neutral - Pit Lane Grey
  neutral: '#42526E',
  neutralLight: '#F4F5F7',
  
  // Success - Podium Gold
  success: '#FFD700',
  successLight: '#FFF9E6',
};

// =============================================================================
// ERROR CODES
// =============================================================================
export const ERROR_CODES = {
  FLOW_DETECTION_FAILED: 'E001',
  AI_CLASSIFICATION_FAILED: 'E002',
  STORAGE_READ_FAILED: 'E003',
  STORAGE_WRITE_FAILED: 'E004',
  API_TIMEOUT: 'E005',
  INVALID_USER: 'E006',
  RATE_LIMITED: 'E007',
  CONTEXT_SAVE_FAILED: 'E008',
  CONTEXT_RESTORE_FAILED: 'E009',
};

// =============================================================================
// DEFAULT VALUES
// =============================================================================
export const DEFAULTS = {
  flowSession: {
    isActive: false,
    startTime: null,
    duration: 0,
    product: null,
    activityScore: 0,
  },
  
  userPreferences: {
    flowThreshold: 30,
    enableNotifications: true,
    enableAI: true,
    quietHoursStart: null,
    quietHoursEnd: null,
  },
  
  dailyMetrics: {
    totalFlowTime: 0,
    blockedCount: 0,
    urgentCount: 0,
    timeSaved: 0,
    dollarValue: 0,
    sessions: [],
  },
};
