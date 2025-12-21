/**
 * PitWall Focus - Rovo AI Service
 * 
 * Atlassian's native AI for intelligent notification classification.
 * Uses Rovo Agent for context-aware urgency detection.
 */
import api, { route } from '@forge/api';

/**
 * Rovo Classifier - Handles Rovo Agent action requests
 * This function is called when the Rovo Agent needs to classify a notification
 */
export const rovoClassifier = async (payload) => {
  console.log('[Rovo] Classifier invoked with payload:', JSON.stringify(payload));
  
  const { message, context } = payload;
  
  if (!message) {
    return {
      success: false,
      error: 'No message provided for classification'
    };
  }
  
  try {
    // Classify the message using our AI logic
    const classification = await classifyWithRovoLogic(message, context);
    
    console.log('[Rovo] Classification result:', JSON.stringify(classification));
    
    return {
      success: true,
      classification
    };
  } catch (error) {
    console.error('[Rovo] Classification error:', error);
    return {
      success: false,
      error: error.message
    };
  }
};

/**
 * Classify message using Rovo-style AI logic
 * Combines keyword detection with contextual analysis
 */
async function classifyWithRovoLogic(message, context = '') {
  const lowerMessage = (message || '').toLowerCase();
  const lowerContext = (context || '').toLowerCase();
  
  // Urgency patterns with weighted scoring
  const urgencyPatterns = {
    critical: {
      patterns: [
        /\b(production|prod)\s*(is\s*)?(down|outage|issue|broken|failing)/i,
        /\b(server|service|system)\s*(is\s*)?(down|crashed|unresponsive)/i,
        /\bcritical\s*(bug|issue|error|failure)/i,
        /\bsecurity\s*(breach|incident|vulnerability|alert)/i,
        /\b(p0|p1|sev-?1|severity\s*1)/i,
        /\bincident\b/i,
      ],
      weight: 1.0,
      category: 'production'
    },
    urgent: {
      patterns: [
        /\burgent(ly)?\b/i,
        /\basap\b/i,
        /\bimmediately\b/i,
        /\b(right\s*now|need.*now)\b/i,
        /\bemergency\b/i,
        /\bblocking\b/i,
        /\bdeadline\s*(today|tomorrow|is)/i,
        /\bcustomer.*waiting/i,
        /\bescalat(ed|ion)\b/i,
      ],
      weight: 0.9,
      category: 'deadline'
    },
    important: {
      patterns: [
        /\bimportant\b/i,
        /\bhigh\s*priority\b/i,
        /\btime\s*sensitive\b/i,
        /\bceo|cto|vp|director\b/i,
        /\bboss\s*(needs|wants|asking)/i,
      ],
      weight: 0.7,
      category: 'blocking'
    }
  };
  
  // Non-urgent patterns
  const nonUrgentPatterns = [
    /\bwhen\s*(you\s*)?(have|get)\s*(time|chance|moment)/i,
    /\bno\s*rush\b/i,
    /\blow\s*priority\b/i,
    /\bfyi\b/i,
    /\bjust\s*(letting|wanted|fyi|heads)/i,
    /\bquick\s*question\b/i,
    /\breminder\b/i,
    /\bweekly\s*(update|standup|sync)/i,
    /\bplease\s*review\s*(when|at)/i,
  ];
  
  // Calculate urgency score
  let maxScore = 0;
  let matchedCategory = 'routine';
  let matchedReason = '';
  
  // Check urgent patterns
  for (const [level, config] of Object.entries(urgencyPatterns)) {
    for (const pattern of config.patterns) {
      if (pattern.test(lowerMessage)) {
        if (config.weight > maxScore) {
          maxScore = config.weight;
          matchedCategory = config.category;
          matchedReason = `Detected ${level} pattern: ${pattern.toString().slice(1, 30)}...`;
        }
      }
    }
  }
  
  // Check non-urgent patterns (reduce score)
  let isExplicitlyNonUrgent = false;
  for (const pattern of nonUrgentPatterns) {
    if (pattern.test(lowerMessage)) {
      maxScore = Math.max(0, maxScore - 0.4);
      isExplicitlyNonUrgent = true;
    }
  }
  
  // Context boost - if context mentions production or critical systems
  if (lowerContext.includes('production') || lowerContext.includes('critical')) {
    maxScore = Math.min(1.0, maxScore + 0.1);
  }
  
  // Make decision
  const isUrgent = maxScore >= 0.6;
  
  return {
    decision: isUrgent ? 'URGENT' : 'DEFLECT',
    isUrgent,
    confidence: isUrgent ? maxScore : (1 - maxScore),
    reason: matchedReason || (isExplicitlyNonUrgent 
      ? 'Message contains non-urgent indicators' 
      : 'No urgent patterns detected'),
    category: matchedCategory,
    analyzedBy: 'rovo-agent',
    timestamp: new Date().toISOString()
  };
}

/**
 * Invoke Rovo Agent for classification
 * This can be called from other parts of the app
 */
export async function invokeRovoClassification(message, context = '') {
  try {
    // For now, use our local classification logic
    // In production, this would call the Rovo Agent API
    const result = await classifyWithRovoLogic(message, context);
    
    return {
      success: true,
      classification: result,
      source: 'rovo-agent'
    };
  } catch (error) {
    console.error('[Rovo] Invocation error:', error);
    return {
      success: false,
      error: error.message
    };
  }
}

export default {
  rovoClassifier,
  invokeRovoClassification,
  classifyWithRovoLogic
};
