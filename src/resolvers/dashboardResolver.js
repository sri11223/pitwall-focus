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
      flowState,
      todaySessions,
      blockedNotifications,
      urgentNotifications,
      weeklyMetrics,
      savedContext,
    ] = await Promise.all([
      getFlowState(userId),
      getFlowSessions(userId, today),
      getBlockedNotifications(userId, today),
      getUrgentNotifications(userId, today),
      getMetricsHistory(userId, 7),
      getSavedContext(userId),
    ]);
    
    // Calculate flow metrics
    const flowMetrics = calculateFlowMetrics(todaySessions);
    
    // Calculate notification metrics
    const notifMetrics = calculateNotificationMetrics({
      blocked: blockedNotifications,
      urgent: urgentNotifications,
    });
    
    // Current session info
    const currentSession = flowState?.session?.isActive ? {
      isActive: true,
      duration: flowState.session.duration,
      startTime: flowState.session.startTime,
      product: flowState.session.product,
      status: flowState.session.duration >= 30 
        ? TERMINOLOGY.flowActive 
        : TERMINOLOGY.flowStarting,
    } : null;
    
    // Find personal best
    const allTimeSessions = [...todaySessions];
    const longestSession = findLongestSession(allTimeSessions);
    
    // Weekly trends
    const weeklyTrend = weeklyMetrics.map(day => ({
      date: day.date,
      flowTime: day.totalFlowTime || 0,
      blocked: day.blockedCount || 0,
    }));
    
    // Calculate week totals
    const weekFlowTime = weeklyMetrics.reduce((sum, d) => sum + (d.totalFlowTime || 0), 0);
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
        
        // Today's Stats
        today: {
          flowTime: flowMetrics.totalFlowTime,
          flowTimeFormatted: formatDuration(flowMetrics.totalFlowTime),
          sessions: flowMetrics.totalSessions,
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
        
        // This Week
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

// Export the resolver
export const dashboardResolver = resolver.getDefinitions();
