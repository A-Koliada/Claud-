/**
 * Cache Manager for Creatio Notifications Extension
 * Manages chrome.storage.local for caching and temporary state
 */

import { logger } from '../utils/logger.js';
import { errorHandler } from '../utils/error-handler.js';

class CacheManager {
  constructor() {
    this.CACHE_PREFIX = 'cache_';
    this.STATE_PREFIX = 'state_';
  }

  /**
   * Set connection state
   * @param {string} state - Connection state
   * @param {string} message - Optional message
   * @returns {Promise<void>}
   */
  async setConnectionState(state, message = null) {
    try {
      await chrome.storage.local.set({
        connectionState: state,
        connectionMessage: message,
        connectionTimestamp: new Date().toISOString()
      });
      logger.debug(`Connection state: ${state}`);
    } catch (error) {
      errorHandler.handle(error, { context: 'Set connection state' });
    }
  }

  /**
   * Get connection state
   * @returns {Promise<Object>} Connection state object
   */
  async getConnectionState() {
    try {
      const result = await chrome.storage.local.get([
        'connectionState',
        'connectionMessage',
        'connectionTimestamp'
      ]);
      return {
        state: result.connectionState || 'disconnected',
        message: result.connectionMessage || null,
        timestamp: result.connectionTimestamp || null
      };
    } catch (error) {
      errorHandler.handle(error, { context: 'Get connection state' });
      return { state: 'disconnected', message: null, timestamp: null };
    }
  }

  /**
   * Set last sync timestamp
   * @param {string} timestamp - ISO timestamp
   * @returns {Promise<void>}
   */
  async setLastSyncTimestamp(timestamp) {
    try {
      await chrome.storage.local.set({ lastSyncTimestamp: timestamp });
      logger.debug('Last sync timestamp updated');
    } catch (error) {
      errorHandler.handle(error, { context: 'Set last sync timestamp' });
    }
  }

  /**
   * Get last sync timestamp
   * @returns {Promise<string|null>} ISO timestamp or null
   */
  async getLastSyncTimestamp() {
    try {
      const result = await chrome.storage.local.get('lastSyncTimestamp');
      return result.lastSyncTimestamp || null;
    } catch (error) {
      errorHandler.handle(error, { context: 'Get last sync timestamp' });
      return null;
    }
  }

  /**
   * Add operation to offline queue
   * @param {Object} operation - Operation object
   * @returns {Promise<void>}
   */
  async addToOfflineQueue(operation) {
    try {
      const result = await chrome.storage.local.get('offlineQueue');
      const queue = result.offlineQueue || [];

      queue.push({
        ...operation,
        id: `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
        timestamp: new Date().toISOString(),
        retryCount: 0
      });

      await chrome.storage.local.set({ offlineQueue: queue });
      logger.info('Added operation to offline queue');
    } catch (error) {
      errorHandler.handle(error, { context: 'Add to offline queue' });
    }
  }

  /**
   * Get offline queue
   * @returns {Promise<Array>} Array of operations
   */
  async getOfflineQueue() {
    try {
      const result = await chrome.storage.local.get('offlineQueue');
      return result.offlineQueue || [];
    } catch (error) {
      errorHandler.handle(error, { context: 'Get offline queue' });
      return [];
    }
  }

  /**
   * Remove operation from offline queue
   * @param {string} operationId - Operation ID
   * @returns {Promise<void>}
   */
  async removeFromOfflineQueue(operationId) {
    try {
      const result = await chrome.storage.local.get('offlineQueue');
      const queue = result.offlineQueue || [];

      const updatedQueue = queue.filter(op => op.id !== operationId);
      await chrome.storage.local.set({ offlineQueue: updatedQueue });
      logger.debug(`Removed operation from queue: ${operationId}`);
    } catch (error) {
      errorHandler.handle(error, { context: 'Remove from offline queue' });
    }
  }

  /**
   * Clear offline queue
   * @returns {Promise<void>}
   */
  async clearOfflineQueue() {
    try {
      await chrome.storage.local.set({ offlineQueue: [] });
      logger.info('Offline queue cleared');
    } catch (error) {
      errorHandler.handle(error, { context: 'Clear offline queue' });
    }
  }

  /**
   * Cache notifications count
   * @param {Object} counts - Counts object
   * @returns {Promise<void>}
   */
  async cacheNotificationsCount(counts) {
    try {
      await chrome.storage.local.set({ cachedNotificationsCount: counts });
    } catch (error) {
      errorHandler.handle(error, { context: 'Cache notifications count' });
    }
  }

  /**
   * Get cached notifications count
   * @returns {Promise<Object>} Counts object
   */
  async getCachedNotificationsCount() {
    try {
      const result = await chrome.storage.local.get('cachedNotificationsCount');
      return result.cachedNotificationsCount || { total: 0, unread: 0, read: 0 };
    } catch (error) {
      errorHandler.handle(error, { context: 'Get cached notifications count' });
      return { total: 0, unread: 0, read: 0 };
    }
  }

  /**
   * Save popup state
   * @param {Object} state - Popup state
   * @returns {Promise<void>}
   */
  async savePopupState(state) {
    try {
      await chrome.storage.local.set({ popupState: state });
    } catch (error) {
      errorHandler.handle(error, { context: 'Save popup state' });
    }
  }

  /**
   * Get popup state
   * @returns {Promise<Object>} Popup state
   */
  async getPopupState() {
    try {
      const result = await chrome.storage.local.get('popupState');
      return result.popupState || {
        lastShownNotifications: [],
        pendingNotifications: []
      };
    } catch (error) {
      errorHandler.handle(error, { context: 'Get popup state' });
      return { lastShownNotifications: [], pendingNotifications: [] };
    }
  }

  /**
   * Set cache item
   * @param {string} key - Cache key
   * @param {*} value - Cache value
   * @param {number} ttl - Time to live in seconds (optional)
   * @returns {Promise<void>}
   */
  async setCache(key, value, ttl = null) {
    try {
      const cacheKey = this.CACHE_PREFIX + key;
      const cacheValue = {
        value: value,
        timestamp: Date.now(),
        ttl: ttl
      };
      await chrome.storage.local.set({ [cacheKey]: cacheValue });
    } catch (error) {
      errorHandler.handle(error, { context: `Set cache: ${key}` });
    }
  }

  /**
   * Get cache item
   * @param {string} key - Cache key
   * @returns {Promise<*>} Cached value or null
   */
  async getCache(key) {
    try {
      const cacheKey = this.CACHE_PREFIX + key;
      const result = await chrome.storage.local.get(cacheKey);
      const cacheValue = result[cacheKey];

      if (!cacheValue) {
        return null;
      }

      // Check TTL
      if (cacheValue.ttl) {
        const age = (Date.now() - cacheValue.timestamp) / 1000;
        if (age > cacheValue.ttl) {
          // Expired
          await this.removeCache(key);
          return null;
        }
      }

      return cacheValue.value;
    } catch (error) {
      errorHandler.handle(error, { context: `Get cache: ${key}` });
      return null;
    }
  }

  /**
   * Remove cache item
   * @param {string} key - Cache key
   * @returns {Promise<void>}
   */
  async removeCache(key) {
    try {
      const cacheKey = this.CACHE_PREFIX + key;
      await chrome.storage.local.remove(cacheKey);
    } catch (error) {
      errorHandler.handle(error, { context: `Remove cache: ${key}` });
    }
  }

  /**
   * Clear all cache
   * @returns {Promise<void>}
   */
  async clearAllCache() {
    try {
      const all = await chrome.storage.local.get(null);
      const cacheKeys = Object.keys(all).filter(key => key.startsWith(this.CACHE_PREFIX));
      await chrome.storage.local.remove(cacheKeys);
      logger.info('All cache cleared');
    } catch (error) {
      errorHandler.handle(error, { context: 'Clear all cache' });
    }
  }

  /**
   * Get storage usage
   * @returns {Promise<Object>} Storage usage info
   */
  async getStorageUsage() {
    try {
      const bytesInUse = await chrome.storage.local.getBytesInUse();
      const quota = chrome.storage.local.QUOTA_BYTES || 10485760; // 10MB default

      return {
        bytesInUse,
        quota,
        percentUsed: (bytesInUse / quota * 100).toFixed(2)
      };
    } catch (error) {
      errorHandler.handle(error, { context: 'Get storage usage' });
      return { bytesInUse: 0, quota: 0, percentUsed: 0 };
    }
  }

  /**
   * Clear all local storage
   * @returns {Promise<void>}
   */
  async clearAll() {
    try {
      await chrome.storage.local.clear();
      logger.info('All local storage cleared');
    } catch (error) {
      errorHandler.handle(error, { context: 'Clear all local storage' });
    }
  }
}

// Create singleton instance
export const cacheManager = new CacheManager();
