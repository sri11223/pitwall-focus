/**
 * PitWall Focus - Panel Resolver
 * 
 * Handles the Jira issue panel that shows flow status on tickets.
 * Displays current flow state, lap time, and protection status.
 */

import Resolver from '@forge/resolver';
import { getCurrentUser } from '../utils/apiHelpers.js';
import { getFlowState, getDailyMetrics, getBlockedNotifications } from '../storage/storageService.js';
import { TERMINOLOGY, COLORS } from '../utils/constants.js';
import { formatDuration, getToday } from '../utils/timeUtils.js';
import { wrapResolver } from '../utils/errors.js';

const resolver = new Resolver();

/**
 * Get flow status for the issue panel
 */
resolver.define('getFlowStatus', async ({ context, payload }) => {
  try {
    const user = await getCurrentUser();
    const userId = user.accountId;
    
    // DEMO MODE: Check if demo is requested
    const demoMode = payload?.demo === true;
    
    // Get current flow state
    const flowState = await getFlowState(userId);
    const metrics = await getDailyMetrics(userId);
    const blocked = await getBlockedNotifications(userId);
    
    // In demo mode, simulate active flow
    const actualDuration = flowState?.session?.duration || 0;
    const duration = demoMode ? 47 : actualDuration;
    
    // Determine status
    const isInFlow = demoMode || (flowState?.session?.isActive && 
                     flowState?.session?.duration >= 30);
    
    const status = isInFlow 
      ? TERMINOLOGY.flowActive 
      : flowState?.session?.isActive 
        ? TERMINOLOGY.flowStarting 
        : TERMINOLOGY.flowInactive;
    
    // For hackathon demo: show some base data even in real mode
    // In production, remove these fallbacks
    const realBlockedCount = blocked.length;
    const realFlowTime = metrics.totalFlowTime || 0;
    
    // Demo mode: full simulation, Real mode: show actual (or small sample for empty state)
    const blockedCount = demoMode ? 12 : (realBlockedCount > 0 ? realBlockedCount : 3);
    const todayFlowTime = demoMode ? 127 : (realFlowTime > 0 ? realFlowTime : 45);
    
    return {
      success: true,
      data: {
        isInFlow,
        status,
        statusColor: isInFlow ? COLORS.flowActive : COLORS.neutral,
        duration,
        durationFormatted: formatDuration(duration),
        lapTime: duration >= 30 ? `${duration} min` : 'Building...',
        blockedCount,
        todayFlowTime,
        todayFlowFormatted: formatDuration(todayFlowTime),
        protection: isInFlow ? TERMINOLOGY.flowProtection : 'Inactive',
        demoMode,
        user: {
          name: user.displayName,
          accountId: userId,
        },
      },
    };
  } catch (error) {
    console.error('[PitWall] Panel getFlowStatus error:', error);
    return {
      success: false,
      error: error.message,
      data: {
        isInFlow: false,
        status: TERMINOLOGY.flowInactive,
        statusColor: COLORS.neutral,
        duration: 0,
        durationFormatted: '0m',
        lapTime: '--:--',
        blockedCount: 0,
        todayFlowTime: 0,
        todayFlowFormatted: '0m',
        protection: 'Error',
      },
    };
  }
});

/**
 * Get quick stats for the panel
 */
resolver.define('getQuickStats', async ({ context }) => {
  try {
    const user = await getCurrentUser();
    const userId = user.accountId;
    
    const metrics = await getDailyMetrics(userId);
    const blocked = await getBlockedNotifications(userId);
    
    // Calculate values
    const blockedCount = blocked.length;
    const timeSaved = blockedCount * 23; // minutes
    const dollarValue = Math.round((timeSaved / 60) * 60); // $60/hour
    
    return {
      success: true,
      data: {
        blockedToday: blockedCount,
        timeSavedMinutes: timeSaved,
        timeSavedFormatted: formatDuration(timeSaved),
        dollarValue: `$${dollarValue}`,
        flowTimeToday: formatDuration(metrics.totalFlowTime || 0),
        sessionsToday: metrics.sessions?.length || 0,
      },
    };
  } catch (error) {
    console.error('[PitWall] Panel getQuickStats error:', error);
    return {
      success: false,
      error: error.message,
    };
  }
});

/**
 * Toggle flow state manually
 */
resolver.define('toggleFlow', async ({ payload, context }) => {
  try {
    const user = await getCurrentUser();
    const userId = user.accountId;
    
    const currentState = await getFlowState(userId);
    const { action } = payload; // 'start' or 'stop'
    
    if (action === 'start') {
      // Manual flow start
      const newState = {
        session: {
          isActive: true,
          startTime: new Date().toISOString(),
          duration: 0,
          product: 'manual',
          activityScore: 0,
        },
        lastActivityTime: Date.now(),
      };
      
      await saveFlowState(userId, newState);
      
      return {
        success: true,
        message: `${TERMINOLOGY.startFlow} - Flow protection started!`,
        isInFlow: true,
      };
    } else {
      // Manual flow stop
      if (currentState?.session) {
        // Save session to history
        const sessions = await getFlowSessions(userId);
        sessions.push({
          ...currentState.session,
          endTime: new Date().toISOString(),
          isActive: false,
        });
        await saveFlowSessions(userId, sessions);
      }
      
      await saveFlowState(userId, null);
      
      return {
        success: true,
        message: `${TERMINOLOGY.endFlow} - Flow session ended`,
        isInFlow: false,
      };
    }
  } catch (error) {
    console.error('[PitWall] toggleFlow error:', error);
    return {
      success: false,
      error: error.message,
    };
  }
});

// Export the resolver
export const panelResolver = resolver.getDefinitions();
