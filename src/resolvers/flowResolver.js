/**
 * PitWall Focus - Flow Resolver
 * 
 * Handles the scheduled flow monitoring trigger.
 * Runs every minute to check and update user flow states.
 */

import { 
  detectFlowState, 
  FlowSession,
  calculateFlowMetrics 
} from '../core/flowEngine.js';
import { 
  getFlowState, 
  saveFlowState, 
  addFlowSession,
  updateDailyMetrics,
  updateTeamMetrics,
} from '../storage/storageService.js';
import { getCurrentUser } from '../utils/apiHelpers.js';
import { getToday, getDurationMinutes } from '../utils/timeUtils.js';
import { FLOW_CONFIG } from '../utils/constants.js';

/**
 * Flow Monitor - Scheduled Trigger
 * 
 * This function runs on a schedule (every minute) to:
 * 1. Detect user activity across Atlassian products
 * 2. Update flow state based on continuous activity
 * 3. Save metrics for dashboard display
 */
export async function flowMonitor(event) {
  console.log('[PitWall] 🏎️ Flow monitor triggered');
  
  try {
    // Get current user
    // Note: In a scheduled trigger, we need to process all active users
    // For demo, we'll handle the trigger context
    
    const { context } = event;
    
    // In production, you'd iterate over all users with active sessions
    // For demo, we'll use a simpler approach
    
    // Check if we have user context
    if (!context?.accountId) {
      console.log('[PitWall] No user context in scheduled trigger');
      return { success: true, message: 'No user context' };
    }
    
    const userId = context.accountId;
    
    // Get existing flow state
    const existingState = await getFlowState(userId);
    
    // Detect current flow state
    const flowUpdate = await detectFlowState(userId, existingState);
    
    console.log('[PitWall] Flow update:', {
      userId,
      transition: flowUpdate.transition,
      isInFlow: flowUpdate.isInFlow,
      duration: flowUpdate.duration,
    });
    
    // Handle state transitions
    switch (flowUpdate.transition) {
      case 'STARTED':
        // New session started
        await saveFlowState(userId, {
          session: flowUpdate.session.toJSON(),
          lastActivityTime: flowUpdate.lastActivityTime,
        });
        console.log('[PitWall] 🟢 Flow session started');
        break;
        
      case 'IN_FLOW':
      case 'BUILDING':
        // Update existing session
        await saveFlowState(userId, {
          session: flowUpdate.session.toJSON(),
          lastActivityTime: flowUpdate.lastActivityTime,
        });
        
        if (flowUpdate.transition === 'IN_FLOW' && flowUpdate.duration === 30) {
          console.log('[PitWall] 🏎️ QUALIFYING MODE ACTIVATED!');
        }
        break;
        
      case 'ENDED':
        // Session ended - save to history
        await addFlowSession(userId, flowUpdate.session.toJSON());
        await saveFlowState(userId, null);
        
        // Get user info for team metrics
        const user = await getCurrentUser();
        
        // Update daily metrics
        await updateDailyMetrics(userId, {
          totalFlowTime: flowUpdate.session.duration,
          sessions: [flowUpdate.session.toJSON()],
        });
        
        // Update team metrics with user name
        await updateTeamMetrics(userId, {
          name: user?.displayName || 'Team Member',
          totalFlowTime: flowUpdate.session.duration,
          lastSession: flowUpdate.session.toJSON(),
        });
        
        console.log('[PitWall] 🏁 Flow session ended:', flowUpdate.duration, 'minutes');
        break;
        
      case 'IDLE':
        // No change needed
        break;
    }
    
    return {
      success: true,
      transition: flowUpdate.transition,
      isInFlow: flowUpdate.isInFlow,
      duration: flowUpdate.duration,
    };
    
  } catch (error) {
    console.error('[PitWall] Flow monitor error:', error);
    return {
      success: false,
      error: error.message,
    };
  }
}

/**
 * Manual flow state check
 * Called from UI to get current status
 */
export async function checkFlowState(userId) {
  try {
    const existingState = await getFlowState(userId);
    
    if (!existingState?.session) {
      return {
        isInFlow: false,
        session: null,
        duration: 0,
      };
    }
    
    const session = FlowSession.fromJSON(existingState.session);
    
    // Update duration
    if (session.isActive && session.startTime) {
      session.duration = getDurationMinutes(session.startTime);
    }
    
    return {
      isInFlow: session.isQualifyingMode(),
      session: session.toJSON(),
      duration: session.duration,
      status: session.getStatusText(),
    };
  } catch (error) {
    console.error('[PitWall] checkFlowState error:', error);
    throw error;
  }
}

/**
 * Start flow session manually
 */
export async function startFlowSession(userId, product = 'manual') {
  const session = new FlowSession({
    userId,
    product,
    isActive: true,
  });
  
  await saveFlowState(userId, {
    session: session.toJSON(),
    lastActivityTime: Date.now(),
  });
  
  return session.toJSON();
}

/**
 * End flow session manually
 */
export async function endFlowSession(userId) {
  const existingState = await getFlowState(userId);
  
  if (!existingState?.session) {
    return null;
  }
  
  const session = FlowSession.fromJSON(existingState.session);
  session.end();
  
  // Save to history
  await addFlowSession(userId, session.toJSON());
  
  // Clear current state
  await saveFlowState(userId, null);
  
  // Update metrics
  const metrics = {
    totalFlowTime: session.duration,
    sessions: [session.toJSON()],
  };
  await updateDailyMetrics(userId, metrics);
  await updateTeamMetrics(userId, metrics);
  
  return session.toJSON();
}
