/**
 * PitWall Focus - Error Handling
 * 
 * Custom error classes and error handling utilities for
 * consistent error management across the application.
 */

import { ERROR_CODES } from './constants.js';

/**
 * Base PitWall Error class
 */
export class PitWallError extends Error {
  constructor(code, message, context = {}) {
    super(message);
    this.name = 'PitWallError';
    this.code = code;
    this.context = context;
    this.timestamp = new Date().toISOString();
  }

  toJSON() {
    return {
      name: this.name,
      code: this.code,
      message: this.message,
      context: this.context,
      timestamp: this.timestamp,
    };
  }
}

/**
 * Flow Detection Error
 */
export class FlowDetectionError extends PitWallError {
  constructor(message, context = {}) {
    super(ERROR_CODES.FLOW_DETECTION_FAILED, message, context);
    this.name = 'FlowDetectionError';
  }
}

/**
 * AI Classification Error
 */
export class AIClassificationError extends PitWallError {
  constructor(message, context = {}) {
    super(ERROR_CODES.AI_CLASSIFICATION_FAILED, message, context);
    this.name = 'AIClassificationError';
  }
}

/**
 * Storage Error
 */
export class StorageError extends PitWallError {
  constructor(operation, message, context = {}) {
    const code = operation === 'read' 
      ? ERROR_CODES.STORAGE_READ_FAILED 
      : ERROR_CODES.STORAGE_WRITE_FAILED;
    super(code, message, context);
    this.name = 'StorageError';
    this.operation = operation;
  }
}

/**
 * API Timeout Error
 */
export class APITimeoutError extends PitWallError {
  constructor(apiName, timeout, context = {}) {
    super(
      ERROR_CODES.API_TIMEOUT, 
      `${apiName} API timed out after ${timeout}ms`, 
      { ...context, timeout }
    );
    this.name = 'APITimeoutError';
  }
}

/**
 * Rate Limit Error
 */
export class RateLimitError extends PitWallError {
  constructor(apiName, retryAfter, context = {}) {
    super(
      ERROR_CODES.RATE_LIMITED,
      `${apiName} rate limited. Retry after ${retryAfter}s`,
      { ...context, retryAfter }
    );
    this.name = 'RateLimitError';
  }
}

// =============================================================================
// ERROR HANDLING UTILITIES
// =============================================================================

/**
 * Wrap a function with error handling
 * @param {Function} fn - Function to wrap
 * @param {string} context - Context for error messages
 * @returns {Function} Wrapped function
 */
export function withErrorHandling(fn, context = 'Unknown') {
  return async (...args) => {
    try {
      return await fn(...args);
    } catch (error) {
      console.error(`[PitWall] Error in ${context}:`, error);
      
      if (error instanceof PitWallError) {
        throw error;
      }
      
      throw new PitWallError(
        'E000',
        `Unexpected error in ${context}: ${error.message}`,
        { originalError: error.toString() }
      );
    }
  };
}

/**
 * Wrap resolver function with standard error response
 * @param {Function} resolver - Resolver function
 * @returns {Function} Wrapped resolver
 */
export function wrapResolver(resolver) {
  return async (payload) => {
    try {
      const result = await resolver(payload);
      return {
        success: true,
        data: result,
        error: null,
      };
    } catch (error) {
      console.error('[PitWall] Resolver error:', error);
      
      return {
        success: false,
        data: null,
        error: {
          code: error.code || 'E000',
          message: error.message || 'Unknown error',
          context: error.context || {},
        },
      };
    }
  };
}

/**
 * Retry a function with exponential backoff
 * @param {Function} fn - Function to retry
 * @param {Object} options - Retry options
 * @returns {Promise<any>} Function result
 */
export async function retryWithBackoff(fn, options = {}) {
  const {
    maxRetries = 3,
    initialDelay = 1000,
    maxDelay = 10000,
    backoffFactor = 2,
  } = options;

  let lastError;
  
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      return await fn();
    } catch (error) {
      lastError = error;
      
      // Don't retry on certain errors
      if (error instanceof PitWallError && 
          [ERROR_CODES.INVALID_USER].includes(error.code)) {
        throw error;
      }
      
      if (attempt < maxRetries) {
        const delay = Math.min(
          initialDelay * Math.pow(backoffFactor, attempt),
          maxDelay
        );
        console.log(`[PitWall] Retry attempt ${attempt + 1} after ${delay}ms`);
        await sleep(delay);
      }
    }
  }
  
  throw lastError;
}

/**
 * Sleep helper
 * @param {number} ms - Milliseconds to sleep
 * @returns {Promise<void>}
 */
export function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

/**
 * Safe JSON parse with default value
 * @param {string} json - JSON string
 * @param {any} defaultValue - Default value if parsing fails
 * @returns {any} Parsed value or default
 */
export function safeJsonParse(json, defaultValue = null) {
  try {
    return JSON.parse(json);
  } catch {
    return defaultValue;
  }
}

/**
 * Create error response for UI
 * @param {Error} error - Error object
 * @returns {Object} UI-friendly error response
 */
export function createErrorResponse(error) {
  const isPitWallError = error instanceof PitWallError;
  
  return {
    success: false,
    error: {
      code: isPitWallError ? error.code : 'E000',
      message: getUserFriendlyMessage(error),
      technical: error.message,
    },
  };
}

/**
 * Get user-friendly error message
 * @param {Error} error - Error object
 * @returns {string} User-friendly message
 */
function getUserFriendlyMessage(error) {
  if (!(error instanceof PitWallError)) {
    return 'Something went wrong. Please try again.';
  }
  
  const messages = {
    [ERROR_CODES.FLOW_DETECTION_FAILED]: 
      'Unable to detect your flow state. Activity monitoring will resume shortly.',
    [ERROR_CODES.AI_CLASSIFICATION_FAILED]: 
      'AI classification temporarily unavailable. Using keyword-based fallback.',
    [ERROR_CODES.STORAGE_READ_FAILED]: 
      'Unable to load your data. Please refresh the page.',
    [ERROR_CODES.STORAGE_WRITE_FAILED]: 
      'Unable to save your data. Please try again.',
    [ERROR_CODES.API_TIMEOUT]: 
      'Request timed out. Please check your connection.',
    [ERROR_CODES.RATE_LIMITED]: 
      'Too many requests. Please wait a moment.',
  };
  
  return messages[error.code] || error.message;
}
