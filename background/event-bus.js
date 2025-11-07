/**
 * Event Bus for Creatio Notifications Extension
 * Centralized event-driven communication within Service Worker
 */

import { logger } from '../utils/logger.js';

class EventBus {
  constructor() {
    this.listeners = new Map();
    this.eventHistory = [];
    this.maxHistorySize = 100;
  }

  /**
   * Subscribe to event
   * @param {string} event - Event name
   * @param {Function} callback - Callback function
   * @returns {Function} Unsubscribe function
   */
  on(event, callback) {
    if (!this.listeners.has(event)) {
      this.listeners.set(event, []);
    }

    const callbacks = this.listeners.get(event);
    callbacks.push(callback);

    logger.debug(`Event listener registered: ${event}`);

    // Return unsubscribe function
    return () => this.off(event, callback);
  }

  /**
   * Subscribe to event once (auto-unsubscribe after first call)
   * @param {string} event - Event name
   * @param {Function} callback - Callback function
   * @returns {Function} Unsubscribe function
   */
  once(event, callback) {
    const onceWrapper = (data) => {
      callback(data);
      this.off(event, onceWrapper);
    };

    return this.on(event, onceWrapper);
  }

  /**
   * Unsubscribe from event
   * @param {string} event - Event name
   * @param {Function} callback - Callback function
   */
  off(event, callback) {
    if (!this.listeners.has(event)) return;

    const callbacks = this.listeners.get(event);
    const index = callbacks.indexOf(callback);

    if (index > -1) {
      callbacks.splice(index, 1);
      logger.debug(`Event listener removed: ${event}`);
    }

    // Clean up empty listeners array
    if (callbacks.length === 0) {
      this.listeners.delete(event);
    }
  }

  /**
   * Emit event to all subscribers
   * @param {string} event - Event name
   * @param {*} data - Event data
   */
  emit(event, data = null) {
    // Add to history
    this.addToHistory(event, data);

    // Log event
    logger.debug(`Event emitted: ${event}`, data);

    // Call all listeners
    if (!this.listeners.has(event)) {
      return;
    }

    const callbacks = this.listeners.get(event);

    // Create a copy of callbacks to prevent modification during iteration
    [...callbacks].forEach(callback => {
      try {
        callback(data);
      } catch (error) {
        logger.error(`Error in event listener for ${event}`, error);
      }
    });
  }

  /**
   * Emit event asynchronously
   * @param {string} event - Event name
   * @param {*} data - Event data
   * @returns {Promise<void>}
   */
  async emitAsync(event, data = null) {
    // Add to history
    this.addToHistory(event, data);

    // Log event
    logger.debug(`Event emitted (async): ${event}`, data);

    // Call all listeners asynchronously
    if (!this.listeners.has(event)) {
      return;
    }

    const callbacks = this.listeners.get(event);

    // Execute all callbacks in parallel
    await Promise.all(
      callbacks.map(async callback => {
        try {
          await callback(data);
        } catch (error) {
          logger.error(`Error in async event listener for ${event}`, error);
        }
      })
    );
  }

  /**
   * Remove all listeners for an event
   * @param {string} event - Event name
   */
  removeAllListeners(event) {
    if (event) {
      this.listeners.delete(event);
      logger.debug(`All listeners removed for: ${event}`);
    } else {
      this.listeners.clear();
      logger.debug('All event listeners cleared');
    }
  }

  /**
   * Get listener count for an event
   * @param {string} event - Event name
   * @returns {number} Number of listeners
   */
  listenerCount(event) {
    return this.listeners.has(event) ? this.listeners.get(event).length : 0;
  }

  /**
   * Get all event names with listeners
   * @returns {Array<string>} Array of event names
   */
  getEventNames() {
    return Array.from(this.listeners.keys());
  }

  /**
   * Add event to history
   * @param {string} event - Event name
   * @param {*} data - Event data
   */
  addToHistory(event, data) {
    this.eventHistory.push({
      event,
      data,
      timestamp: new Date().toISOString()
    });

    // Limit history size
    if (this.eventHistory.length > this.maxHistorySize) {
      this.eventHistory.shift();
    }
  }

  /**
   * Get event history
   * @param {string} event - Optional event name filter
   * @returns {Array} Event history
   */
  getHistory(event = null) {
    if (event) {
      return this.eventHistory.filter(entry => entry.event === event);
    }
    return this.eventHistory;
  }

  /**
   * Clear event history
   */
  clearHistory() {
    this.eventHistory = [];
    logger.debug('Event history cleared');
  }
}

// Create singleton instance
export const eventBus = new EventBus();

/**
 * Standard events used in the extension:
 *
 * - 'auth:success' - Successful authentication
 * - 'auth:failed' - Authentication failed
 * - 'auth:logout' - User logged out
 *
 * - 'sync:start' - Synchronization started
 * - 'sync:complete' - Synchronization completed
 * - 'sync:error' - Synchronization error
 * - 'sync:progress' - Synchronization progress update
 *
 * - 'notification:new' - New notification received
 * - 'notification:updated' - Notification updated
 * - 'notification:deleted' - Notification deleted
 * - 'notification:read' - Notification marked as read
 * - 'notification:unread' - Notification marked as unread
 *
 * - 'connection:stateChanged' - Connection state changed
 * - 'connection:online' - Connection is online
 * - 'connection:offline' - Connection is offline
 * - 'connection:error' - Connection error
 *
 * - 'settings:changed' - Settings changed
 * - 'settings:reset' - Settings reset to defaults
 *
 * - 'popup:opened' - Popup opened
 * - 'popup:closed' - Popup closed
 * - 'popup:shown' - Notification popup shown
 *
 * - 'badge:updated' - Badge count updated
 * - 'icon:updated' - Extension icon updated
 */
