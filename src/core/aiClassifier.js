/**
 * PitWall Focus - AI Notification Classifier
 * 
 * Uses Atlassian Rovo AI (primary) with Google Gemini fallback.
 * Like an F1 Race Engineer filtering radio communications
 * to only interrupt the driver for critical issues.
 */

import { fetch } from '@forge/api';
import { AI_CONFIG, TERMINOLOGY } from '../utils/constants.js';
import { AIClassificationError } from '../utils/errors.js';
import { retryWithBackoff } from '../utils/errors.js';
import { invokeRovoClassification } from '../services/rovoService.js';

/**
 * Classification Result
 */
export class ClassificationResult {
  constructor(data) {
    this.decision = data.decision; // 'URGENT' or 'DEFERRABLE'
    this.confidence = data.confidence || 0.8;
    this.reason = data.reason || '';
    this.method = data.method || 'ai'; // 'ai' or 'keyword'
    this.timestamp = new Date().toISOString();
  }

  isUrgent() {
    return this.decision === AI_CONFIG.categories.URGENT;
  }

  getDisplayStatus() {
    return this.isUrgent() ? TERMINOLOGY.urgent : TERMINOLOGY.deferred;
  }

  toJSON() {
    return {
      decision: this.decision,
      confidence: this.confidence,
      reason: this.reason,
      method: this.method,
      timestamp: this.timestamp,
    };
  }
}

/**
 * AI Classifier using Google Gemini
 */
export class GeminiClassifier {
  constructor(apiKey) {
    this.apiKey = apiKey;
    this.baseUrl = 'https://generativelanguage.googleapis.com/v1beta';
    this.model = AI_CONFIG.model;
  }

  /**
   * Classify a notification using Gemini AI
   * @param {Object} notification - Notification to classify
   * @returns {Promise<ClassificationResult>} Classification result
   */
  async classify(notification) {
    const prompt = this.buildPrompt(notification);
    
    try {
      const response = await retryWithBackoff(
        () => this.callGeminiAPI(prompt),
        { maxRetries: 2, initialDelay: 500 }
      );
      
      return this.parseResponse(response);
    } catch (error) {
      console.warn('[PitWall] Gemini API failed, using fallback:', error.message);
      return this.fallbackClassification(notification);
    }
  }

  /**
   * Build the classification prompt
   */
  buildPrompt(notification) {
    return `You are an F1 Race Engineer protecting a driver's focus during a critical lap. 
Your job is to analyze incoming radio communications (Jira notifications) and decide:
- Only interrupt the driver for URGENT issues (crashes, safety, race-ending problems)
- Defer everything else until the pit stop (after the flow session)

Analyze this Jira notification:

---
NOTIFICATION CONTENT: "${notification.content || notification.summary || 'No content'}"
ISSUE KEY: ${notification.issueKey || 'Unknown'}
ISSUE PRIORITY: ${notification.priority || 'Unknown'}
SENDER: ${notification.sender || 'Unknown'}
TYPE: ${notification.type || 'update'}
---

URGENT criteria (interrupt immediately):
- Production system down or degraded
- Security vulnerability or breach
- Blocker issue affecting multiple people
- Critical bug in live system
- Incident requiring immediate response
- Words like: "production", "down", "critical", "blocker", "security", "urgent", "emergency", "incident"

DEFERRABLE criteria (batch for later):
- Comments and discussions
- Status updates
- Thank you messages
- Meeting reminders
- Feature requests
- Code review requests (non-blocking)
- General updates

Respond with ONLY a JSON object in this exact format:
{"decision": "URGENT" or "DEFERRABLE", "confidence": 0.0-1.0, "reason": "brief explanation"}`;
  }

  /**
   * Call the Gemini API
   */
  async callGeminiAPI(prompt) {
    const url = `${this.baseUrl}/models/${this.model}:generateContent?key=${this.apiKey}`;
    
    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        contents: [{
          parts: [{
            text: prompt
          }]
        }],
        generationConfig: {
          temperature: 0.1, // Low temperature for consistent classification
          maxOutputTokens: 100,
        },
        safetySettings: [
          {
            category: 'HARM_CATEGORY_HARASSMENT',
            threshold: 'BLOCK_NONE'
          },
          {
            category: 'HARM_CATEGORY_HATE_SPEECH',
            threshold: 'BLOCK_NONE'
          }
        ]
      }),
    });

    if (!response.ok) {
      const error = await response.text();
      throw new Error(`Gemini API error: ${response.status} - ${error}`);
    }

    return await response.json();
  }

  /**
   * Parse Gemini API response
   */
  parseResponse(apiResponse) {
    try {
      const text = apiResponse.candidates?.[0]?.content?.parts?.[0]?.text || '';
      
      // Extract JSON from response
      const jsonMatch = text.match(/\{[\s\S]*\}/);
      if (!jsonMatch) {
        throw new Error('No JSON found in response');
      }
      
      const parsed = JSON.parse(jsonMatch[0]);
      
      // Validate decision
      const decision = parsed.decision?.toUpperCase();
      if (!['URGENT', 'DEFERRABLE'].includes(decision)) {
        throw new Error(`Invalid decision: ${decision}`);
      }
      
      return new ClassificationResult({
        decision,
        confidence: parsed.confidence || 0.8,
        reason: parsed.reason || 'AI classification',
        method: 'ai',
      });
    } catch (error) {
      console.warn('[PitWall] Failed to parse AI response:', error);
      throw error;
    }
  }

  /**
   * Fallback keyword-based classification when AI is unavailable
   */
  fallbackClassification(notification) {
    const content = (
      (notification.content || '') + 
      (notification.summary || '') + 
      (notification.priority || '')
    ).toLowerCase();

    // Check for urgent keywords
    const isUrgent = AI_CONFIG.urgentKeywords.some(
      keyword => content.includes(keyword.toLowerCase())
    );

    // Check for definitely deferrable keywords
    const isDeferrable = AI_CONFIG.deferrableKeywords.some(
      keyword => content.includes(keyword.toLowerCase())
    );

    let decision = AI_CONFIG.categories.DEFERRABLE;
    let reason = 'No urgent keywords detected';
    let confidence = 0.6;

    if (isUrgent && !isDeferrable) {
      decision = AI_CONFIG.categories.URGENT;
      reason = 'Urgent keywords detected in content';
      confidence = 0.7;
    } else if (notification.priority?.toLowerCase() === 'highest' || 
               notification.priority?.toLowerCase() === 'blocker') {
      decision = AI_CONFIG.categories.URGENT;
      reason = 'High priority issue';
      confidence = 0.75;
    }

    return new ClassificationResult({
      decision,
      confidence,
      reason,
      method: 'keyword',
    });
  }
}

/**
 * Get the Gemini API key from environment
 * In production, this should be stored as a Forge environment variable
 */
function getApiKey() {
  // Forge stores secrets in environment variables
  // Set via: forge variables set GEMINI_API_KEY <your-key>
  return process.env.GEMINI_API_KEY || '';
}

/**
 * Create classifier instance
 */
let classifierInstance = null;

export function getClassifier() {
  if (!classifierInstance) {
    const apiKey = getApiKey();
    classifierInstance = new GeminiClassifier(apiKey);
  }
  return classifierInstance;
}

/**
 * Classify a notification (main entry point)
 * Uses Rovo AI as primary, Gemini as fallback
 * 
 * @param {Object} notification - Notification object with content, issueKey, etc.
 * @returns {Promise<ClassificationResult>} Classification result
 */
export async function classifyNotification(notification) {
  const content = notification.content || notification.summary || '';
  
  // Try Rovo AI first (Atlassian native)
  try {
    console.log('[PitWall] Attempting Rovo AI classification...');
    const rovoResult = await invokeRovoClassification(content, notification.issueKey || '');
    
    if (rovoResult.success && rovoResult.classification) {
      console.log('[PitWall] Rovo classification successful');
      return new ClassificationResult({
        decision: rovoResult.classification.isUrgent ? 'URGENT' : 'DEFERRABLE',
        confidence: rovoResult.classification.confidence,
        reason: rovoResult.classification.reason,
        method: 'rovo-ai',
      });
    }
  } catch (rovoError) {
    console.warn('[PitWall] Rovo AI failed, trying Gemini:', rovoError.message);
  }
  
  // Fallback to Gemini
  const classifier = getClassifier();
  
  if (!classifier.apiKey) {
    console.warn('[PitWall] No Gemini API key configured, using keyword fallback');
    return classifier.fallbackClassification(notification);
  }
  
  return await classifier.classify(notification);
}

/**
 * Batch classify multiple notifications
 * 
 * @param {Array} notifications - Array of notification objects
 * @returns {Promise<Array>} Array of classification results
 */
export async function batchClassify(notifications) {
  // Process in parallel with concurrency limit
  const results = [];
  const batchSize = 5;
  
  for (let i = 0; i < notifications.length; i += batchSize) {
    const batch = notifications.slice(i, i + batchSize);
    const batchResults = await Promise.all(
      batch.map(n => classifyNotification(n))
    );
    results.push(...batchResults);
  }
  
  return results;
}

/**
 * Quick check if notification seems urgent (without AI)
 * Useful for fast pre-filtering
 * 
 * @param {Object} notification - Notification to check
 * @returns {boolean} Whether it might be urgent
 */
export function quickUrgencyCheck(notification) {
  const content = (notification.content || notification.summary || '').toLowerCase();
  
  // Quick check for obvious urgent indicators
  const urgentPatterns = [
    /production.*down/i,
    /site.*down/i,
    /security.*breach/i,
    /critical.*bug/i,
    /blocker/i,
    /p0|p1|sev1|sev2/i,
    /urgent/i,
    /emergency/i,
  ];
  
  return urgentPatterns.some(pattern => pattern.test(content));
}
