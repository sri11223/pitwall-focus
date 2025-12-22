/**
 * PitWall Focus - API Helpers
 * 
 * Wrapper functions for Atlassian product APIs (Jira, Confluence, Bitbucket)
 * with error handling and response normalization.
 */

import api, { route } from '@forge/api';

// =============================================================================
// JIRA API HELPERS
// =============================================================================

/**
 * Get current user info from Jira
 * @returns {Promise<Object>} User object
 */
export async function getCurrentUser() {
  try {
    const response = await api.asUser().requestJira(route`/rest/api/3/myself`);
    if (!response.ok) {
      throw new Error(`Failed to get user: ${response.status}`);
    }
    return await response.json();
  } catch (error) {
    console.error('[PitWall] getCurrentUser error:', error);
    throw error;
  }
}

/**
 * Get user's recent Jira activity
 * @param {string} accountId - User's Atlassian account ID
 * @param {number} minutes - Look back period in minutes
 * @returns {Promise<Object>} Activity summary
 */
export async function getJiraActivity(accountId, minutes = 30) {
  try {
    const since = new Date(Date.now() - minutes * 60 * 1000).toISOString();
    
    // Get recently updated issues assigned to or reported by user
    const jql = `(assignee = "${accountId}" OR reporter = "${accountId}") AND updated >= "${since.split('T')[0]}"`;
    
    const response = await api.asUser().requestJira(
      route`/rest/api/3/search?jql=${encodeURIComponent(jql)}&maxResults=50&fields=key,summary,updated`
    );
    
    if (!response.ok) {
      console.warn('[PitWall] Jira activity fetch failed:', response.status);
      return { issues: [], count: 0 };
    }
    
    const data = await response.json();
    return {
      issues: data.issues || [],
      count: data.total || 0,
    };
  } catch (error) {
    console.error('[PitWall] getJiraActivity error:', error);
    return { issues: [], count: 0 };
  }
}

/**
 * Get specific Jira issue details
 * @param {string} issueKey - Issue key (e.g., "PROJ-123")
 * @returns {Promise<Object>} Issue object
 */
export async function getJiraIssue(issueKey) {
  try {
    const response = await api.asUser().requestJira(
      route`/rest/api/3/issue/${issueKey}?fields=summary,description,status,priority,assignee,reporter,labels`
    );
    
    if (!response.ok) {
      throw new Error(`Failed to get issue ${issueKey}: ${response.status}`);
    }
    
    return await response.json();
  } catch (error) {
    console.error('[PitWall] getJiraIssue error:', error);
    throw error;
  }
}

/**
 * Get Jira issue comments (most recent)
 * @param {string} issueKey - Issue key (e.g., "PROJ-123")
 * @param {number} maxResults - Maximum comments to return
 * @returns {Promise<Array>} Array of comments
 */
export async function getIssueComments(issueKey, maxResults = 5) {
  try {
    const response = await api.asUser().requestJira(
      route`/rest/api/3/issue/${issueKey}/comment?maxResults=${maxResults}&orderBy=-created`
    );
    
    if (!response.ok) {
      console.error('[PitWall] getIssueComments failed:', response.status);
      return [];
    }
    
    const data = await response.json();
    return (data.comments || []).map(comment => ({
      id: comment.id,
      author: comment.author?.displayName || 'Unknown',
      body: extractTextFromADF(comment.body),
      created: comment.created,
    }));
  } catch (error) {
    console.error('[PitWall] getIssueComments error:', error);
    return [];
  }
}

/**
 * Extract plain text from Atlassian Document Format (ADF)
 * @param {Object} adf - ADF document object
 * @returns {string} Plain text
 */
function extractTextFromADF(adf) {
  if (!adf || !adf.content) return '';
  
  let text = '';
  const extractText = (node) => {
    if (node.type === 'text' && node.text) {
      text += node.text;
    }
    if (node.content) {
      node.content.forEach(extractText);
    }
  };
  
  adf.content.forEach(extractText);
  return text.trim();
}

/**
 * Get Jira issue changelog for activity detection
 * @param {string} issueKey - Issue key
 * @returns {Promise<Array>} Changelog entries
 */
export async function getIssueChangelog(issueKey) {
  try {
    const response = await api.asUser().requestJira(
      route`/rest/api/3/issue/${issueKey}/changelog?maxResults=20`
    );
    
    if (!response.ok) {
      return [];
    }
    
    const data = await response.json();
    return data.values || [];
  } catch (error) {
    console.error('[PitWall] getIssueChangelog error:', error);
    return [];
  }
}

// =============================================================================
// WORK LOGGING - Actually useful features!
// =============================================================================

/**
 * Log work time to a Jira issue (worklog)
 * @param {string} issueKey - Issue key
 * @param {number} minutes - Time spent in minutes
 * @param {string} comment - Optional work comment
 * @returns {Promise<Object>} Result
 */
export async function logWorkTime(issueKey, minutes, comment = '') {
  try {
    if (!issueKey || minutes < 1) {
      return { success: false, error: 'Invalid issue or time' };
    }
    
    // Convert minutes to seconds for Jira API
    const timeSpentSeconds = Math.round(minutes * 60);
    
    const worklog = {
      timeSpentSeconds,
      comment: comment ? {
        type: 'doc',
        version: 1,
        content: [
          {
            type: 'paragraph',
            content: [
              {
                type: 'text',
                text: comment,
              },
            ],
          },
        ],
      } : undefined,
    };
    
    const response = await api.asUser().requestJira(
      route`/rest/api/3/issue/${issueKey}/worklog`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(worklog),
      }
    );
    
    if (!response.ok) {
      const error = await response.text();
      console.error('[PitWall] logWorkTime failed:', response.status, error);
      return { success: false, error: `Failed to log time: ${response.status}` };
    }
    
    const result = await response.json();
    console.log('[PitWall] Work time logged:', minutes, 'min to', issueKey);
    
    return { 
      success: true, 
      worklogId: result.id,
      timeLogged: minutes,
    };
  } catch (error) {
    console.error('[PitWall] logWorkTime error:', error);
    return { success: false, error: error.message };
  }
}

/**
 * Add a comment to a Jira issue
 * @param {string} issueKey - Issue key
 * @param {string} commentText - Comment text
 * @returns {Promise<Object>} Result
 */
export async function addIssueComment(issueKey, commentText) {
  try {
    if (!issueKey || !commentText) {
      return { success: false, error: 'Invalid issue or comment' };
    }
    
    const comment = {
      body: {
        type: 'doc',
        version: 1,
        content: [
          {
            type: 'paragraph',
            content: [
              {
                type: 'text',
                text: commentText,
              },
            ],
          },
        ],
      },
    };
    
    const response = await api.asUser().requestJira(
      route`/rest/api/3/issue/${issueKey}/comment`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(comment),
      }
    );
    
    if (!response.ok) {
      console.error('[PitWall] addIssueComment failed:', response.status);
      return { success: false, error: `Failed to add comment: ${response.status}` };
    }
    
    console.log('[PitWall] Comment added to', issueKey);
    return { success: true };
  } catch (error) {
    console.error('[PitWall] addIssueComment error:', error);
    return { success: false, error: error.message };
  }
}

/**
 * Transition a Jira issue to a new status
 * @param {string} issueKey - Issue key
 * @param {string} targetStatus - Target status name (e.g., "In Progress", "Done")
 * @returns {Promise<Object>} Result
 */
export async function transitionIssue(issueKey, targetStatus) {
  try {
    // First get available transitions
    const transResponse = await api.asUser().requestJira(
      route`/rest/api/3/issue/${issueKey}/transitions`
    );
    
    if (!transResponse.ok) {
      return { success: false, error: 'Failed to get transitions' };
    }
    
    const transData = await transResponse.json();
    const transitions = transData.transitions || [];
    
    // Find the transition that matches target status
    const targetTransition = transitions.find(t => 
      t.name.toLowerCase().includes(targetStatus.toLowerCase()) ||
      t.to?.name?.toLowerCase().includes(targetStatus.toLowerCase())
    );
    
    if (!targetTransition) {
      console.log('[PitWall] Available transitions:', transitions.map(t => t.name));
      return { 
        success: false, 
        error: `No transition found to "${targetStatus}"`,
        availableTransitions: transitions.map(t => t.name),
      };
    }
    
    // Perform the transition
    const response = await api.asUser().requestJira(
      route`/rest/api/3/issue/${issueKey}/transitions`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ transition: { id: targetTransition.id } }),
      }
    );
    
    if (!response.ok) {
      console.error('[PitWall] transitionIssue failed:', response.status);
      return { success: false, error: `Failed to transition: ${response.status}` };
    }
    
    console.log('[PitWall] Issue', issueKey, 'transitioned to', targetStatus);
    return { success: true, newStatus: targetTransition.to?.name };
  } catch (error) {
    console.error('[PitWall] transitionIssue error:', error);
    return { success: false, error: error.message };
  }
}

/**
 * Get available transitions for an issue
 * @param {string} issueKey - Issue key
 * @returns {Promise<Array>} Available transitions
 */
export async function getAvailableTransitions(issueKey) {
  try {
    const response = await api.asUser().requestJira(
      route`/rest/api/3/issue/${issueKey}/transitions`
    );
    
    if (!response.ok) {
      return [];
    }
    
    const data = await response.json();
    return (data.transitions || []).map(t => ({
      id: t.id,
      name: t.name,
      to: t.to?.name,
    }));
  } catch (error) {
    console.error('[PitWall] getAvailableTransitions error:', error);
    return [];
  }
}

// =============================================================================
// CONFLUENCE API HELPERS
// =============================================================================

/**
 * Get user's recent Confluence activity
 * @param {string} accountId - User's Atlassian account ID
 * @param {number} minutes - Look back period in minutes
 * @returns {Promise<Object>} Activity summary
 */
export async function getConfluenceActivity(accountId, minutes = 30) {
  try {
    // Get recently modified content by user
    const response = await api.asUser().requestConfluence(
      route`/wiki/api/v2/pages?contributor=${accountId}&sort=-modified-date&limit=20`
    );
    
    if (!response.ok) {
      console.warn('[PitWall] Confluence activity fetch failed:', response.status);
      return { pages: [], count: 0 };
    }
    
    const data = await response.json();
    
    // Filter to only include recent activity
    const since = Date.now() - minutes * 60 * 1000;
    const recentPages = (data.results || []).filter(page => {
      const modified = new Date(page.version?.createdAt || 0).getTime();
      return modified >= since;
    });
    
    return {
      pages: recentPages,
      count: recentPages.length,
    };
  } catch (error) {
    console.error('[PitWall] getConfluenceActivity error:', error);
    return { pages: [], count: 0 };
  }
}

/**
 * Get Confluence page details
 * @param {string} pageId - Page ID
 * @returns {Promise<Object>} Page object
 */
export async function getConfluencePage(pageId) {
  try {
    const response = await api.asUser().requestConfluence(
      route`/wiki/api/v2/pages/${pageId}?body-format=storage`
    );
    
    if (!response.ok) {
      throw new Error(`Failed to get page ${pageId}: ${response.status}`);
    }
    
    return await response.json();
  } catch (error) {
    console.error('[PitWall] getConfluencePage error:', error);
    throw error;
  }
}

/**
 * Search Confluence for pages with specific label
 * @param {string} label - Label to search for
 * @returns {Promise<Array>} Array of pages
 */
export async function searchConfluenceByLabel(label) {
  try {
    const response = await api.asUser().requestConfluence(
      route`/wiki/api/v2/pages?label=${label}&limit=10`
    );
    
    if (!response.ok) {
      return [];
    }
    
    const data = await response.json();
    return data.results || [];
  } catch (error) {
    console.error('[PitWall] searchConfluenceByLabel error:', error);
    return [];
  }
}

// =============================================================================
// BITBUCKET API HELPERS  
// =============================================================================

/**
 * Get user's recent Bitbucket commits
 * @param {string} accountId - User's account ID
 * @param {number} minutes - Look back period in minutes
 * @returns {Promise<Object>} Commit activity summary
 */
export async function getBitbucketActivity(accountId, minutes = 30) {
  try {
    // Note: Bitbucket API access depends on workspace configuration
    // This is a simplified implementation
    
    // For demo purposes, we'll simulate commit detection
    // In production, you'd query the actual Bitbucket API
    
    return {
      commits: [],
      count: 0,
      hasRecentActivity: false,
    };
  } catch (error) {
    console.error('[PitWall] getBitbucketActivity error:', error);
    return { commits: [], count: 0, hasRecentActivity: false };
  }
}

// =============================================================================
// COMBINED ACTIVITY DETECTION
// =============================================================================

/**
 * Get combined activity across all Atlassian products
 * @param {string} accountId - User's Atlassian account ID
 * @param {number} minutes - Look back period in minutes
 * @returns {Promise<Object>} Combined activity summary
 */
export async function getCombinedActivity(accountId, minutes = 30) {
  try {
    // Fetch activity from all products in parallel
    const [jiraActivity, confluenceActivity, bitbucketActivity] = await Promise.all([
      getJiraActivity(accountId, minutes),
      getConfluenceActivity(accountId, minutes),
      getBitbucketActivity(accountId, minutes),
    ]);
    
    // Calculate activity score
    const activityScore = 
      (jiraActivity.count * 2) + 
      (confluenceActivity.count * 3) + 
      (bitbucketActivity.count * 5);
    
    // Determine primary product
    let primaryProduct = null;
    if (bitbucketActivity.count > 0) {
      primaryProduct = 'bitbucket';
    } else if (confluenceActivity.count >= jiraActivity.count && confluenceActivity.count > 0) {
      primaryProduct = 'confluence';
    } else if (jiraActivity.count > 0) {
      primaryProduct = 'jira';
    }
    
    return {
      jira: jiraActivity,
      confluence: confluenceActivity,
      bitbucket: bitbucketActivity,
      activityScore,
      primaryProduct,
      hasActivity: activityScore > 0,
      totalItems: jiraActivity.count + confluenceActivity.count + bitbucketActivity.count,
    };
  } catch (error) {
    console.error('[PitWall] getCombinedActivity error:', error);
    return {
      jira: { issues: [], count: 0 },
      confluence: { pages: [], count: 0 },
      bitbucket: { commits: [], count: 0 },
      activityScore: 0,
      primaryProduct: null,
      hasActivity: false,
      totalItems: 0,
    };
  }
}

// =============================================================================
// NOTIFICATION HELPERS
// =============================================================================

/**
 * Get notification details from Jira
 * @param {string} notificationId - Notification ID
 * @returns {Promise<Object>} Notification object
 */
export async function getNotificationDetails(notificationId) {
  // Note: Jira doesn't have a direct notification API
  // Notifications are typically derived from issue events
  // This is a placeholder for the notification structure
  
  return {
    id: notificationId,
    type: 'unknown',
    content: '',
    issueKey: null,
    sender: null,
    createdAt: new Date().toISOString(),
  };
}

/**
 * Parse issue event into notification format
 * @param {Object} event - Jira issue event
 * @returns {Object} Normalized notification object
 */
export function parseIssueEvent(event) {
  const { issue, user, changelog, comment } = event;
  
  let content = '';
  let type = 'update';
  
  if (comment) {
    content = comment.body || '';
    type = 'comment';
  } else if (changelog?.items?.length > 0) {
    const changes = changelog.items.map(item => 
      `${item.field}: ${item.fromString} → ${item.toString}`
    ).join(', ');
    content = `Issue updated: ${changes}`;
    type = 'status_change';
  }
  
  return {
    id: `${issue?.key}-${Date.now()}`,
    type,
    content,
    issueKey: issue?.key,
    issueSummary: issue?.fields?.summary,
    priority: issue?.fields?.priority?.name,
    sender: user?.displayName || 'Unknown',
    senderAccountId: user?.accountId,
    createdAt: new Date().toISOString(),
  };
}

// =============================================================================
// SMART CONTEXT CAPTURE
// =============================================================================

/**
 * Get full context for an issue (for auto-capture feature)
 * @param {string} issueKey - Issue key
 * @returns {Promise<Object>} Full issue context
 */
export async function getIssueFullContext(issueKey) {
  try {
    // Get issue details with more fields
    const response = await api.asUser().requestJira(
      route`/rest/api/3/issue/${issueKey}?fields=summary,description,status,priority,assignee,reporter,labels,comment,created,updated,subtasks,parent,issuelinks&expand=changelog`
    );
    
    if (!response.ok) {
      console.error('[PitWall] getIssueFullContext failed:', response.status);
      return null;
    }
    
    const issue = await response.json();
    
    // Extract recent comments (last 3)
    const comments = (issue.fields?.comment?.comments || [])
      .slice(-3)
      .map(c => ({
        author: c.author?.displayName,
        body: extractTextFromADF(c.body),
        created: c.created,
      }));
    
    // Extract linked issues
    const linkedIssues = (issue.fields?.issuelinks || []).map(link => ({
      type: link.type?.name,
      key: link.outwardIssue?.key || link.inwardIssue?.key,
      summary: link.outwardIssue?.fields?.summary || link.inwardIssue?.fields?.summary,
    }));
    
    // Extract recent changelog (last 5 changes)
    const recentChanges = (issue.changelog?.histories || [])
      .slice(-5)
      .map(h => ({
        author: h.author?.displayName,
        date: h.created,
        changes: h.items?.map(i => `${i.field}: ${i.fromString} → ${i.toString}`).join(', '),
      }));
    
    return {
      key: issue.key,
      summary: issue.fields?.summary,
      description: extractTextFromADF(issue.fields?.description),
      status: issue.fields?.status?.name,
      priority: issue.fields?.priority?.name,
      assignee: issue.fields?.assignee?.displayName,
      labels: issue.fields?.labels || [],
      comments,
      linkedIssues,
      recentChanges,
      subtasks: (issue.fields?.subtasks || []).map(s => ({ key: s.key, summary: s.fields?.summary })),
      parent: issue.fields?.parent ? { key: issue.fields.parent.key, summary: issue.fields.parent.fields?.summary } : null,
      lastUpdated: issue.fields?.updated,
    };
  } catch (error) {
    console.error('[PitWall] getIssueFullContext error:', error);
    return null;
  }
}

// =============================================================================
// SMART "WHAT'S NEXT" SUGGESTIONS
// =============================================================================

/**
 * Get user's pending work items for "What's Next" feature
 * @param {string} accountId - User's account ID
 * @returns {Promise<Object>} Prioritized work items
 */
export async function getWhatsNext(accountId) {
  try {
    // Get assigned issues sorted by priority and due date
    const jql = `assignee = "${accountId}" AND status NOT IN (Done, Closed, Resolved) ORDER BY priority DESC, duedate ASC, updated DESC`;
    
    const response = await api.asUser().requestJira(
      route`/rest/api/3/search?jql=${encodeURIComponent(jql)}&maxResults=10&fields=key,summary,status,priority,duedate,labels,issuetype,updated`
    );
    
    if (!response.ok) {
      console.error('[PitWall] getWhatsNext search failed:', response.status);
      return { suggestions: [], error: 'Failed to fetch issues' };
    }
    
    const data = await response.json();
    const issues = data.issues || [];
    
    // Categorize issues
    const urgent = [];
    const highPriority = [];
    const inProgress = [];
    const readyToStart = [];
    
    for (const issue of issues) {
      const priority = issue.fields?.priority?.name?.toLowerCase() || '';
      const status = issue.fields?.status?.name?.toLowerCase() || '';
      const dueDate = issue.fields?.duedate;
      const labels = issue.fields?.labels || [];
      
      const item = {
        key: issue.key,
        summary: issue.fields?.summary,
        status: issue.fields?.status?.name,
        priority: issue.fields?.priority?.name,
        type: issue.fields?.issuetype?.name,
        dueDate,
        labels,
        lastUpdated: issue.fields?.updated,
      };
      
      // Categorize
      if (labels.includes('urgent') || labels.includes('blocker') || priority === 'highest') {
        urgent.push(item);
      } else if (status.includes('progress') || status.includes('review')) {
        inProgress.push(item);
      } else if (priority === 'high') {
        highPriority.push(item);
      } else {
        readyToStart.push(item);
      }
    }
    
    // Build smart suggestions
    const suggestions = [];
    
    if (urgent.length > 0) {
      suggestions.push({
        type: 'urgent',
        emoji: '🚨',
        message: `${urgent.length} urgent issue${urgent.length > 1 ? 's' : ''} need attention!`,
        issues: urgent.slice(0, 2),
      });
    }
    
    if (inProgress.length > 0) {
      suggestions.push({
        type: 'continue',
        emoji: '▶️',
        message: 'Continue where you left off',
        issues: inProgress.slice(0, 2),
      });
    }
    
    if (highPriority.length > 0) {
      suggestions.push({
        type: 'high',
        emoji: '⚡',
        message: 'High priority items',
        issues: highPriority.slice(0, 2),
      });
    }
    
    if (readyToStart.length > 0 && suggestions.length < 3) {
      suggestions.push({
        type: 'ready',
        emoji: '📋',
        message: 'Ready to start',
        issues: readyToStart.slice(0, 2),
      });
    }
    
    return {
      suggestions,
      totalPending: issues.length,
      urgentCount: urgent.length,
      inProgressCount: inProgress.length,
    };
  } catch (error) {
    console.error('[PitWall] getWhatsNext error:', error);
    return { suggestions: [], error: error.message };
  }
}
