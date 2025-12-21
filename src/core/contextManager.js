/**
 * PitWall Focus - Context Manager
 * 
 * Saves and restores developer workspace context when urgent
 * interruptions occur during flow state.
 * 
 * Like F1 pit crew preparing for ultra-fast context switches.
 */

import { STORAGE_KEYS, TERMINOLOGY } from '../utils/constants.js';
import { getNow, getDurationMinutes } from '../utils/timeUtils.js';

/**
 * Workspace Context Entity
 */
export class WorkspaceContext {
  constructor(data = {}) {
    this.id = data.id || `ctx-${Date.now()}`;
    this.userId = data.userId;
    this.savedAt = data.savedAt || getNow();
    this.reason = data.reason || 'Urgent interruption';
    this.jiraTickets = data.jiraTickets || [];
    this.confluencePages = data.confluencePages || [];
    this.bitbucketBranch = data.bitbucketBranch || null;
    this.notes = data.notes || '';
    this.flowDuration = data.flowDuration || 0;
    this.restoredAt = data.restoredAt || null;
    this.isRestored = data.isRestored || false;
  }

  /**
   * Add Jira ticket to context
   */
  addJiraTicket(issueKey, summary = '') {
    if (!this.jiraTickets.find(t => t.key === issueKey)) {
      this.jiraTickets.push({ key: issueKey, summary });
    }
  }

  /**
   * Add Confluence page to context
   */
  addConfluencePage(pageId, title = '', url = '') {
    if (!this.confluencePages.find(p => p.id === pageId)) {
      this.confluencePages.push({ id: pageId, title, url });
    }
  }

  /**
   * Set Bitbucket branch
   */
  setBitbucketBranch(repoSlug, branchName) {
    this.bitbucketBranch = { repo: repoSlug, branch: branchName };
  }

  /**
   * Mark as restored
   */
  markRestored() {
    this.restoredAt = getNow();
    this.isRestored = true;
  }

  /**
   * Get URLs for restoration
   */
  getRestoreUrls(baseUrl = '') {
    const urls = [];

    // Jira tickets
    this.jiraTickets.forEach(ticket => {
      urls.push({
        type: 'jira',
        label: ticket.key,
        description: ticket.summary,
        url: `${baseUrl}/browse/${ticket.key}`,
      });
    });

    // Confluence pages
    this.confluencePages.forEach(page => {
      urls.push({
        type: 'confluence',
        label: page.title || `Page ${page.id}`,
        description: 'Confluence page',
        url: page.url || `${baseUrl}/wiki/spaces/~${page.id}`,
      });
    });

    // Bitbucket branch
    if (this.bitbucketBranch) {
      urls.push({
        type: 'bitbucket',
        label: this.bitbucketBranch.branch,
        description: `Branch in ${this.bitbucketBranch.repo}`,
        url: `${baseUrl}/bitbucket/projects/${this.bitbucketBranch.repo}/branches/${this.bitbucketBranch.branch}`,
      });
    }

    return urls;
  }

  /**
   * Get summary for display
   */
  getSummary() {
    const parts = [];
    
    if (this.jiraTickets.length > 0) {
      parts.push(`${this.jiraTickets.length} Jira ticket(s)`);
    }
    if (this.confluencePages.length > 0) {
      parts.push(`${this.confluencePages.length} Confluence page(s)`);
    }
    if (this.bitbucketBranch) {
      parts.push(`1 Git branch`);
    }

    return parts.length > 0 
      ? parts.join(', ') 
      : 'No context saved';
  }

  toJSON() {
    return {
      id: this.id,
      userId: this.userId,
      savedAt: this.savedAt,
      reason: this.reason,
      jiraTickets: this.jiraTickets,
      confluencePages: this.confluencePages,
      bitbucketBranch: this.bitbucketBranch,
      notes: this.notes,
      flowDuration: this.flowDuration,
      restoredAt: this.restoredAt,
      isRestored: this.isRestored,
    };
  }

  static fromJSON(data) {
    return new WorkspaceContext(data);
  }
}

/**
 * Create context from current flow state and activity
 * 
 * @param {string} userId - User ID
 * @param {Object} flowState - Current flow state
 * @param {Object} activity - Recent activity data
 * @param {string} reason - Reason for saving context
 * @returns {WorkspaceContext} New context object
 */
export function createContextFromState(userId, flowState, activity, reason = '') {
  const context = new WorkspaceContext({
    userId,
    reason: reason || `${TERMINOLOGY.contextSwitch} - Urgent notification`,
    flowDuration: flowState?.session?.duration || 0,
  });

  // Add Jira tickets from activity
  if (activity?.jira?.issues) {
    activity.jira.issues.forEach(issue => {
      context.addJiraTicket(issue.key, issue.fields?.summary);
    });
  }

  // Add Confluence pages from activity
  if (activity?.confluence?.pages) {
    activity.confluence.pages.forEach(page => {
      context.addConfluencePage(page.id, page.title);
    });
  }

  // Note: Bitbucket branch detection would require additional API calls
  // For demo, we'll skip this or use mock data

  return context;
}

/**
 * Calculate time saved by using context restore
 * 
 * @param {WorkspaceContext} context - Restored context
 * @returns {Object} Time savings metrics
 */
export function calculateContextSavings(context) {
  // Normal context switch cost: 23 minutes
  const normalRecoveryTime = 23;
  
  // With context restore: estimated 2 minutes
  const fastRecoveryTime = 2;
  
  // Time saved
  const timeSaved = normalRecoveryTime - fastRecoveryTime;
  
  // Items that help recovery
  const itemCount = 
    context.jiraTickets.length + 
    context.confluencePages.length + 
    (context.bitbucketBranch ? 1 : 0);

  return {
    normalRecoveryMinutes: normalRecoveryTime,
    fastRecoveryMinutes: fastRecoveryTime,
    timeSavedMinutes: timeSaved,
    itemCount,
    flowDurationPreserved: context.flowDuration,
  };
}

/**
 * Format context for display in UI
 * 
 * @param {WorkspaceContext} context - Context to format
 * @returns {Object} Display-ready context data
 */
export function formatContextForDisplay(context) {
  const c = context instanceof WorkspaceContext 
    ? context 
    : WorkspaceContext.fromJSON(context);
  
  return {
    id: c.id,
    savedAt: c.savedAt,
    reason: c.reason,
    summary: c.getSummary(),
    itemCount: c.jiraTickets.length + c.confluencePages.length + (c.bitbucketBranch ? 1 : 0),
    items: [
      ...c.jiraTickets.map(t => ({
        type: 'jira',
        icon: '🎫',
        label: t.key,
        description: t.summary,
      })),
      ...c.confluencePages.map(p => ({
        type: 'confluence',
        icon: '📄',
        label: p.title || 'Page',
        description: 'Confluence',
      })),
      ...(c.bitbucketBranch ? [{
        type: 'bitbucket',
        icon: '🔀',
        label: c.bitbucketBranch.branch,
        description: c.bitbucketBranch.repo,
      }] : []),
    ],
    flowDuration: c.flowDuration,
    isRestored: c.isRestored,
    restoredAt: c.restoredAt,
  };
}

/**
 * Merge multiple contexts (for history view)
 * 
 * @param {Array} contexts - Array of context objects
 * @returns {Object} Aggregated context data
 */
export function aggregateContextHistory(contexts) {
  if (!contexts || contexts.length === 0) {
    return {
      totalContexts: 0,
      totalItems: 0,
      totalTimeSaved: 0,
      restoredCount: 0,
    };
  }

  let totalItems = 0;
  let restoredCount = 0;

  contexts.forEach(ctx => {
    const c = ctx instanceof WorkspaceContext ? ctx : WorkspaceContext.fromJSON(ctx);
    totalItems += c.jiraTickets.length + c.confluencePages.length + (c.bitbucketBranch ? 1 : 0);
    if (c.isRestored) restoredCount++;
  });

  // Each context restore saves ~21 minutes (23 - 2)
  const timeSavedPerRestore = 21;
  const totalTimeSaved = restoredCount * timeSavedPerRestore;

  return {
    totalContexts: contexts.length,
    totalItems,
    totalTimeSaved,
    restoredCount,
    restoreRate: Math.round((restoredCount / contexts.length) * 100),
  };
}
