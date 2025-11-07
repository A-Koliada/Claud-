/**
 * Centralized error handler for Creatio Notifications Extension
 * Classifies and handles different types of errors
 */

import { logger } from './logger.js';

class ErrorHandler {
  constructor() {
    this.errorHistory = [];
    this.maxErrors = 50;
  }

  /**
   * Handle and classify error
   * @param {Error} error - Error object
   * @param {Object} context - Additional context
   * @returns {Object} Error entry
   */
  handle(error, context = {}) {
    const errorEntry = {
      timestamp: new Date().toISOString(),
      message: error.message || String(error),
      stack: error.stack || null,
      context: context,
      type: this.classifyError(error)
    };

    // Add to history
    this.errorHistory.push(errorEntry);
    if (this.errorHistory.length > this.maxErrors) {
      this.errorHistory.shift();
    }

    // Log error
    logger.error(errorEntry.message, {
      stack: errorEntry.stack,
      context: errorEntry.context,
      type: errorEntry.type
    });

    // Handle by type
    switch (errorEntry.type) {
      case 'NETWORK':
        this.handleNetworkError(error);
        break;
      case 'AUTH':
        this.handleAuthError(error);
        break;
      case 'VALIDATION':
        this.handleValidationError(error);
        break;
      case 'STORAGE':
        this.handleStorageError(error);
        break;
      default:
        this.handleGenericError(error);
    }

    return errorEntry;
  }

  /**
   * Classify error by type
   * @param {Error} error - Error object
   * @returns {string} Error type
   */
  classifyError(error) {
    const message = error.message.toLowerCase();

    if (message.includes('network') || message.includes('fetch') || message.includes('connection')) {
      return 'NETWORK';
    }
    if (message.includes('auth') || message.includes('401') || message.includes('unauthorized')) {
      return 'AUTH';
    }
    if (message.includes('validation') || message.includes('invalid')) {
      return 'VALIDATION';
    }
    if (message.includes('storage') || message.includes('indexeddb') || message.includes('quota')) {
      return 'STORAGE';
    }
    if (message.includes('403') || message.includes('forbidden')) {
      return 'PERMISSION';
    }
    if (message.includes('404') || message.includes('not found')) {
      return 'NOT_FOUND';
    }
    if (message.includes('timeout')) {
      return 'TIMEOUT';
    }

    return 'GENERIC';
  }

  /**
   * Handle network errors
   * @param {Error} error - Error object
   */
  handleNetworkError(error) {
    logger.warn('Network error detected', error);

    // Check internet connection
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      this.showNotification('Network Error', 'No internet connection. Please check your network.');

      // Update connection state if available
      this.updateConnectionState('error', 'No internet connection');
    } else {
      this.updateConnectionState('error', error.message);
    }
  }

  /**
   * Handle authentication errors
   * @param {Error} error - Error object
   */
  handleAuthError(error) {
    logger.warn('Authentication error detected', error);

    // Reset connection state
    this.updateConnectionState('disconnected');

    // Show notification to user
    this.showNotification(
      'Authorization Error',
      'Please login to Creatio again. Your session may have expired.'
    );
  }

  /**
   * Handle validation errors
   * @param {Error} error - Error object
   */
  handleValidationError(error) {
    logger.warn('Validation error', error);
    // Validation errors are usually handled at the source
  }

  /**
   * Handle storage errors
   * @param {Error} error - Error object
   */
  handleStorageError(error) {
    logger.error('Storage error - attempting recovery', error);

    // Check if quota exceeded
    if (error.message.includes('quota')) {
      this.showNotification(
        'Storage Full',
        'Extension storage is full. Please clear some data in settings.'
      );
    }
  }

  /**
   * Handle permission errors
   * @param {Error} error - Error object
   */
  handlePermissionError(error) {
    logger.error('Permission error', error);
    this.showNotification(
      'Permission Denied',
      'Extension does not have required permissions. Please check settings.'
    );
  }

  /**
   * Handle generic errors
   * @param {Error} error - Error object
   */
  handleGenericError(error) {
    logger.error('Unhandled error', error);
  }

  /**
   * Update connection state
   * @param {string} state - New state
   * @param {string} message - Optional message
   */
  updateConnectionState(state, message = null) {
    try {
      // Try to update connection state if the module is available
      if (typeof chrome !== 'undefined' && chrome.runtime) {
        chrome.runtime.sendMessage({
          action: 'connectionStateChanged',
          data: { state, message }
        }).catch(() => {
          // Ignore if service worker is not ready
        });
      }
    } catch (error) {
      // Silently ignore if connection state module is not available
    }
  }

  /**
   * Show notification to user
   * @param {string} title - Notification title
   * @param {string} message - Notification message
   */
  showNotification(title, message) {
    try {
      if (typeof chrome !== 'undefined' && chrome.notifications) {
        chrome.notifications.create({
          type: 'basic',
          iconUrl: chrome.runtime.getURL('assets/icons/icon-128.png'),
          title: title,
          message: message,
          priority: 2
        });
      }
    } catch (error) {
      logger.error('Failed to show notification', error);
    }
  }

  /**
   * Get error history
   * @returns {Array} Error history
   */
  getErrorHistory() {
    return this.errorHistory;
  }

  /**
   * Clear error history
   */
  clearErrorHistory() {
    this.errorHistory = [];
    logger.info('Error history cleared');
  }

  /**
   * Export error history
   * @returns {Promise<void>}
   */
  async exportErrorHistory() {
    try {
      const errorsText = this.errorHistory
        .map(err => {
          return `[${err.timestamp}] [${err.type}] ${err.message}\n` +
                 `Context: ${JSON.stringify(err.context, null, 2)}\n` +
                 `Stack: ${err.stack || 'N/A'}\n` +
                 '---\n';
        })
        .join('\n');

      const blob = new Blob([errorsText], { type: 'text/plain' });
      const url = URL.createObjectURL(blob);

      await chrome.downloads.download({
        url: url,
        filename: `creatio-notifications-errors-${Date.now()}.txt`,
        saveAs: true
      });

      logger.info('Error history exported successfully');
    } catch (error) {
      logger.error('Failed to export error history', error);
    }
  }
}

// Create singleton instance
export const errorHandler = new ErrorHandler();
