/**
 * PitWall Focus - Dashboard Resolver
 * 
 * Handles data for the Developer and Manager dashboards.
 * Provides metrics, trends, and team analytics.
 */

import Resolver from '@forge/resolver';
import { getCurrentUser } from '../utils/apiHelpers.js';
import {
  getFlowState,
  getFlowSessions,
  getDailyMetrics,
  getMetricsHistory,
  getBlockedNotifications,
  getUrgentNotifications,
  getTeamMetrics,
  getSavedContext,
  hasActiveFlowSession,
  saveFlowState,
  saveFlowSessions,
} from '../storage/storageService.js';
import { TERMINOLOGY, METRICS_CONFIG, COLORS } from '../utils/constants.js';
import { 
  formatDuration, 
  getToday, 
  getDaysAgo,
  calculateTotalDuration,
  findLongestSession,
} from '../utils/timeUtils.js';
import { calculateFlowMetrics } from '../core/flowEngine.js';
import { calculateNotificationMetrics } from '../core/notificationManager.js';

const resolver = new Resolver();

/**
 * Get developer dashboard data
 */
resolver.define('getDeveloperDashboard', async ({ context }) => {
  try {
    const user = await getCurrentUser();
    const userId = user.accountId;
    const today = getToday();
    
    // Fetch all data in parallel
    const [
      activeSessionCheck,
      todaySessions,
      blockedNotifications,
      urgentNotifications,
      weeklyMetrics,
      savedContext,
    ] = await Promise.all([
      hasActiveFlowSession(userId), // Check for ANY active session (per-issue or global)
      getFlowSessions(userId, today),
      getBlockedNotifications(userId, today),
      getUrgentNotifications(userId, today),
      getMetricsHistory(userId, 7),
      getSavedContext(userId),
    ]);
    
    // Get the actual flow state from the active session check
    const flowState = activeSessionCheck.flowState;
    
    // Calculate flow metrics from saved sessions
    const flowMetrics = calculateFlowMetrics(todaySessions);
    
    // Calculate notification metrics
    const notifMetrics = calculateNotificationMetrics({
      blocked: blockedNotifications,
      urgent: urgentNotifications,
    });
    
    // Current session info - CALCULATE DURATION DYNAMICALLY from startTime
    // ONLY show active session if hasActiveFlowSession says there's one
    let currentSession = null;
    let currentSessionDuration = 0; // in minutes
    if (activeSessionCheck.isActive && flowState?.session?.isActive) {
      const sessionStartTime = flowState.session.startTime;
      currentSessionDuration = sessionStartTime 
        ? Math.floor((Date.now() - sessionStartTime) / 1000 / 60) // minutes
        : flowState.session.duration || 0;
      
      currentSession = {
        isActive: true,
        duration: currentSessionDuration,
        durationSeconds: sessionStartTime ? Math.floor((Date.now() - sessionStartTime) / 1000) : 0,
        startTime: sessionStartTime,
        product: flowState.session.product,
        issueKey: flowState.session.issueKey,
        status: currentSessionDuration >= 30 
          ? TERMINOLOGY.flowActive 
          : TERMINOLOGY.flowStarting,
      };
    }
    
    // ADD CURRENT SESSION TO TODAY'S TOTAL
    const todayTotalFlowTime = flowMetrics.totalFlowTime + currentSessionDuration;
    
    // Find personal best - include current session if it's the longest
    const allTimeSessions = [...todaySessions];
    if (currentSession && currentSessionDuration > 0) {
      allTimeSessions.push({ duration: currentSessionDuration, isActive: true });
    }
    const longestSession = findLongestSession(allTimeSessions);
    
    // Weekly trends
    const weeklyTrend = weeklyMetrics.map(day => ({
      date: day.date,
      flowTime: day.totalFlowTime || 0,
      blocked: day.blockedCount || 0,
    }));
    
    // Calculate week totals - ADD CURRENT SESSION TO WEEKLY TOTAL TOO
    const weekFlowTimeFromMetrics = weeklyMetrics.reduce((sum, d) => sum + (d.totalFlowTime || 0), 0);
    const weekFlowTime = weekFlowTimeFromMetrics + currentSessionDuration; // Include current active session
    const weekBlocked = weeklyMetrics.reduce((sum, d) => sum + (d.blockedCount || 0), 0);
    const weekTimeSaved = weekBlocked * METRICS_CONFIG.contextSwitchCostMinutes;
    const weekDollarValue = Math.round((weekTimeSaved / 60) * METRICS_CONFIG.developerHourlyRate);
    
    return {
      success: true,
      data: {
        user: {
          name: user.displayName,
          accountId: userId,
          avatarUrl: user.avatarUrls?.['48x48'],
        },
        
        // Current Status
        currentSession,
        isInFlow: currentSession?.isActive && currentSession?.duration >= 30,
        
        // Today's Stats - USE UPDATED TOTAL WITH CURRENT SESSION
        today: {
          flowTime: todayTotalFlowTime,
          flowTimeFormatted: formatDuration(todayTotalFlowTime),
          sessions: flowMetrics.totalSessions + (currentSession ? 1 : 0),
          blocked: notifMetrics.blockedCount,
          urgent: notifMetrics.urgentCount,
          timeSaved: notifMetrics.timeSavedMinutes,
          timeSavedFormatted: formatDuration(notifMetrics.timeSavedMinutes),
          dollarValue: notifMetrics.dollarValue,
          flowPercentage: flowMetrics.flowPercentage,
          deflectionRate: notifMetrics.deflectionRate,
        },
        
        // Personal Records
        records: {
          longestSession: longestSession?.duration || 0,
          longestSessionFormatted: formatDuration(longestSession?.duration || 0),
          personalBest: formatDuration(longestSession?.duration || 0),
        },
        
        // This Week - USE UPDATED TOTAL WITH CURRENT SESSION
        week: {
          flowTime: weekFlowTime,
          flowTimeFormatted: formatDuration(weekFlowTime),
          blocked: weekBlocked,
          timeSaved: weekTimeSaved,
          timeSavedFormatted: formatDuration(weekTimeSaved),
          dollarValue: weekDollarValue,
          trend: weeklyTrend,
        },
        
        // Recent Activity
        recentBlocked: blockedNotifications.slice(-5).reverse().map(n => ({
          id: n.id,
          content: n.content?.substring(0, 100) || 'Notification',
          issueKey: n.issueKey,
          time: n.blockedAt,
          reason: n.classification?.reason || 'Deferred',
        })),
        
        // Saved Context
        hasSavedContext: !!savedContext,
        savedContext: savedContext ? {
          savedAt: savedContext.savedAt,
          summary: `${(savedContext.jiraTickets?.length || 0)} tickets, ${(savedContext.confluencePages?.length || 0)} pages`,
          reason: savedContext.reason,
        } : null,
        
        // Terminology for UI
        terminology: TERMINOLOGY,
        colors: COLORS,
      },
    };
  } catch (error) {
    console.error('[PitWall] getDeveloperDashboard error:', error);
    return {
      success: false,
      error: error.message,
    };
  }
});

/**
 * Get manager dashboard data
 */
resolver.define('getManagerDashboard', async ({ context }) => {
  try {
    const user = await getCurrentUser();
    const today = getToday();
    
    // Get team metrics
    const teamMetrics = await getTeamMetrics(today);
    
    // Get historical team data
    const weeklyTeamData = [];
    for (let i = 0; i < 7; i++) {
      const date = getDaysAgo(i);
      const dayMetrics = await getTeamMetrics(date);
      weeklyTeamData.push({
        date,
        ...dayMetrics,
      });
    }
    
    // Calculate team aggregates
    const totalFlowTime = teamMetrics.totalFlowTime || 0;
    const totalBlocked = teamMetrics.totalBlocked || 0;
    const totalTimeSaved = totalBlocked * METRICS_CONFIG.contextSwitchCostMinutes;
    const totalDollarValue = Math.round((totalTimeSaved / 60) * METRICS_CONFIG.developerHourlyRate);
    
    // Create leaderboard
    const leaderboard = (teamMetrics.members || [])
      .sort((a, b) => (b.totalFlowTime || 0) - (a.totalFlowTime || 0))
      .slice(0, 10)
      .map((member, index) => ({
        rank: index + 1,
        userId: member.userId,
        name: member.name || 'Team Member', // Use stored name
        flowTime: member.totalFlowTime || 0,
        flowTimeFormatted: formatDuration(member.totalFlowTime || 0),
        blocked: member.blockedCount || 0,
        flowPercentage: member.flowPercentage || 0,
      }));
    
    // Find team members with low flow time
    const lowFlowAlerts = (teamMetrics.members || [])
      .filter(m => (m.flowPercentage || 0) < METRICS_CONFIG.lowFlowAlertThreshold)
      .map(m => ({
        userId: m.userId,
        name: m.name || 'Team Member', // Use stored name
        flowPercentage: m.flowPercentage || 0,
        recommendation: 'Consider reducing meeting load or blocking focus time',
      }));
    
    // Weekly trend
    const weeklyTrend = weeklyTeamData.reverse().map(day => ({
      date: day.date,
      totalFlowTime: day.totalFlowTime || 0,
      totalBlocked: day.totalBlocked || 0,
      memberCount: day.members?.length || 0,
    }));
    
    return {
      success: true,
      data: {
        // Overview
        teamSize: teamMetrics.members?.length || 0,
        
        // Today's Team Stats
        today: {
          totalFlowTime,
          totalFlowTimeFormatted: formatDuration(totalFlowTime),
          totalBlocked,
          totalTimeSaved,
          totalTimeSavedFormatted: formatDuration(totalTimeSaved),
          totalDollarValue,
          avgFlowTime: teamMetrics.members?.length 
            ? Math.round(totalFlowTime / teamMetrics.members.length) 
            : 0,
        },
        
        // Leaderboard
        leaderboard,
        
        // Alerts
        alerts: lowFlowAlerts,
        alertCount: lowFlowAlerts.length,
        
        // Weekly Trend
        weeklyTrend,
        
        // Calculated ROI
        weeklyROI: {
          timeSaved: weeklyTeamData.reduce((sum, d) => sum + (d.totalBlocked || 0) * 23, 0),
          dollarValue: Math.round(
            weeklyTeamData.reduce((sum, d) => sum + (d.totalBlocked || 0) * 23, 0) / 60 * 60
          ),
        },
        
        // AI Recommendations
        recommendations: generateTeamRecommendations(teamMetrics, lowFlowAlerts),
        
        terminology: TERMINOLOGY,
        colors: COLORS,
      },
    };
  } catch (error) {
    console.error('[PitWall] getManagerDashboard error:', error);
    return {
      success: false,
      error: error.message,
    };
  }
});

/**
 * Get notification history
 */
resolver.define('getNotificationHistory', async ({ payload, context }) => {
  try {
    const user = await getCurrentUser();
    const userId = user.accountId;
    const { filter = 'all', limit = 20 } = payload || {};
    
    const [blocked, urgent] = await Promise.all([
      getBlockedNotifications(userId),
      getUrgentNotifications(userId),
    ]);
    
    let notifications = [];
    
    if (filter === 'blocked' || filter === 'all') {
      notifications.push(...blocked.map(n => ({ ...n, type: 'blocked' })));
    }
    if (filter === 'urgent' || filter === 'all') {
      notifications.push(...urgent.map(n => ({ ...n, type: 'urgent' })));
    }
    
    // Sort by time, most recent first
    notifications.sort((a, b) => 
      new Date(b.createdAt || b.blockedAt) - new Date(a.createdAt || a.blockedAt)
    );
    
    return {
      success: true,
      data: {
        notifications: notifications.slice(0, limit).map(n => ({
          id: n.id,
          type: n.type,
          content: n.content?.substring(0, 150) || 'Notification',
          issueKey: n.issueKey,
          sender: n.sender,
          time: n.createdAt || n.blockedAt,
          classification: n.classification,
          status: n.type === 'urgent' ? TERMINOLOGY.urgent : TERMINOLOGY.blocked,
        })),
        total: notifications.length,
        blockedCount: blocked.length,
        urgentCount: urgent.length,
      },
    };
  } catch (error) {
    console.error('[PitWall] getNotificationHistory error:', error);
    return {
      success: false,
      error: error.message,
    };
  }
});

/**
 * Generate AI recommendations for team
 */
function generateTeamRecommendations(metrics, alerts) {
  const recommendations = [];
  
  if (alerts.length > 0) {
    recommendations.push({
      priority: 'high',
      title: 'Low Flow Time Alert',
      description: `${alerts.length} team member(s) have flow time below ${METRICS_CONFIG.lowFlowAlertThreshold}%. Consider reviewing their meeting schedules.`,
      action: 'Review calendar blockers',
    });
  }
  
  const avgFlowTime = metrics.members?.length 
    ? metrics.totalFlowTime / metrics.members.length 
    : 0;
  
  if (avgFlowTime < 120) { // Less than 2 hours
    recommendations.push({
      priority: 'medium',
      title: 'Team Flow Time Opportunity',
      description: 'Average team flow time is below 2 hours. Consider implementing "No Meeting" mornings.',
      action: 'Schedule focus blocks',
    });
  }
  
  if (metrics.totalBlocked > 50) {
    recommendations.push({
      priority: 'info',
      title: 'High Interruption Volume',
      description: `${metrics.totalBlocked} notifications were blocked today. Review notification sources for optimization.`,
      action: 'Audit notification settings',
    });
  }
  
  if (recommendations.length === 0) {
    recommendations.push({
      priority: 'success',
      title: 'Team Performing Well',
      description: 'Flow metrics are healthy. Keep up the great work!',
      action: null,
    });
  }
  
  return recommendations;
}

/**
 * Clear all stale/ghost sessions (debug helper)
 */
resolver.define('clearStaleSessions', async ({ context }) => {
  try {
    const user = await getCurrentUser();
    const userId = user.accountId;
    const today = getToday();
    
    // Clear global flow state
    await saveFlowState(userId, null);
    
    // Get and clean up today's sessions - remove any marked as active
    const sessions = await getFlowSessions(userId, today);
    const cleanedSessions = sessions.map(s => ({
      ...s,
      isActive: false,
      endTime: s.endTime || Date.now(),
    }));
    await saveFlowSessions(userId, cleanedSessions, today);
    
    return {
      success: true,
      message: 'Cleared all stale sessions',
      cleanedCount: sessions.filter(s => s.isActive).length,
    };
  } catch (error) {
    return { success: false, error: error.message };
  }
});

// Export the resolver
export const dashboardResolver = resolver.getDefinitions();
