/**
 * IndexedDB Manager for Creatio Notifications Extension
 * Manages notifications, types, and metadata storage
 */

import { logger } from '../utils/logger.js';
import { errorHandler } from '../utils/error-handler.js';

const DB_NAME = 'CreatioNotificationsDB';
const DB_VERSION = 1;

class DBManager {
  constructor() {
    this.db = null;
    this.isInitialized = false;
  }

  /**
   * Initialize database
   * @returns {Promise<IDBDatabase>}
   */
  async initialize() {
    if (this.isInitialized && this.db) {
      return this.db;
    }

    return new Promise((resolve, reject) => {
      const request = indexedDB.open(DB_NAME, DB_VERSION);

      request.onerror = () => {
        const error = new Error(`Failed to open database: ${request.error}`);
        errorHandler.handle(error);
        reject(error);
      };

      request.onsuccess = () => {
        this.db = request.result;
        this.isInitialized = true;
        logger.info('IndexedDB initialized successfully');
        resolve(this.db);
      };

      request.onupgradeneeded = (event) => {
        const db = event.target.result;
        logger.info(`Upgrading database from version ${event.oldVersion} to ${event.newVersion}`);

        // Create notifications store
        if (!db.objectStoreNames.contains('notifications')) {
          const notificationsStore = db.createObjectStore('notifications', { keyPath: 'Id' });

          // Create indexes
          notificationsStore.createIndex('CreatedOn', 'CreatedOn', { unique: false });
          notificationsStore.createIndex('ModifiedOn', 'ModifiedOn', { unique: false });
          notificationsStore.createIndex('DnContactId', 'DnContactId', { unique: false });
          notificationsStore.createIndex('DnIsRead', 'DnIsRead', { unique: false });
          notificationsStore.createIndex('DnNotificationTypeId', 'DnNotificationTypeId', { unique: false });
          notificationsStore.createIndex('_syncStatus', '_syncStatus', { unique: false });

          logger.info('Created notifications object store with indexes');
        }

        // Create notification types store
        if (!db.objectStoreNames.contains('notificationTypes')) {
          const typesStore = db.createObjectStore('notificationTypes', { keyPath: 'Id' });
          logger.info('Created notificationTypes object store');
        }

        // Create sync metadata store
        if (!db.objectStoreNames.contains('syncMetadata')) {
          const metadataStore = db.createObjectStore('syncMetadata', { keyPath: 'key' });
          logger.info('Created syncMetadata object store');
        }
      };
    });
  }

  /**
   * Get object store
   * @param {string} storeName - Store name
   * @param {string} mode - Transaction mode ('readonly' or 'readwrite')
   * @returns {IDBObjectStore}
   */
  getStore(storeName, mode = 'readonly') {
    if (!this.db) {
      throw new Error('Database not initialized');
    }
    const transaction = this.db.transaction(storeName, mode);
    return transaction.objectStore(storeName);
  }

  /**
   * Save notification
   * @param {Object} notification - Notification object
   * @returns {Promise<string>} Notification ID
   */
  async saveNotification(notification) {
    try {
      await this.initialize();

      // Add local metadata
      const notificationWithMeta = {
        ...notification,
        _localModifiedOn: new Date().toISOString(),
        _syncStatus: notification._syncStatus || 'synced',
        _showCount: notification._showCount || 0
      };

      return new Promise((resolve, reject) => {
        const store = this.getStore('notifications', 'readwrite');
        const request = store.put(notificationWithMeta);

        request.onsuccess = () => {
          logger.debug(`Saved notification: ${notification.Id}`);
          resolve(notification.Id);
        };

        request.onerror = () => {
          const error = new Error(`Failed to save notification: ${request.error}`);
          errorHandler.handle(error);
          reject(error);
        };
      });
    } catch (error) {
      errorHandler.handle(error);
      throw error;
    }
  }

  /**
   * Save multiple notifications in batch
   * @param {Array} notifications - Array of notification objects
   * @returns {Promise<number>} Number of saved notifications
   */
  async saveNotifications(notifications) {
    try {
      await this.initialize();

      return new Promise((resolve, reject) => {
        const transaction = this.db.transaction('notifications', 'readwrite');
        const store = transaction.objectStore('notifications');
        let count = 0;

        transaction.oncomplete = () => {
          logger.info(`Saved ${count} notifications in batch`);
          resolve(count);
        };

        transaction.onerror = () => {
          const error = new Error(`Batch save failed: ${transaction.error}`);
          errorHandler.handle(error);
          reject(error);
        };

        notifications.forEach(notification => {
          const notificationWithMeta = {
            ...notification,
            _localModifiedOn: new Date().toISOString(),
            _syncStatus: notification._syncStatus || 'synced',
            _showCount: notification._showCount || 0
          };
          store.put(notificationWithMeta);
          count++;
        });
      });
    } catch (error) {
      errorHandler.handle(error);
      throw error;
    }
  }

  /**
   * Get notification by ID
   * @param {string} id - Notification ID
   * @returns {Promise<Object|null>} Notification object or null
   */
  async getNotification(id) {
    try {
      await this.initialize();

      return new Promise((resolve, reject) => {
        const store = this.getStore('notifications');
        const request = store.get(id);

        request.onsuccess = () => {
          resolve(request.result || null);
        };

        request.onerror = () => {
          const error = new Error(`Failed to get notification: ${request.error}`);
          errorHandler.handle(error);
          reject(error);
        };
      });
    } catch (error) {
      errorHandler.handle(error);
      throw error;
    }
  }

  /**
   * Get all notifications
   * @param {Object} filters - Filter options
   * @returns {Promise<Array>} Array of notifications
   */
  async getNotifications(filters = {}) {
    try {
      await this.initialize();

      return new Promise((resolve, reject) => {
        const store = this.getStore('notifications');
        const request = store.getAll();

        request.onsuccess = () => {
          let notifications = request.result || [];

          // Apply filters
          if (filters.isRead !== undefined) {
            notifications = notifications.filter(n => n.DnIsRead === filters.isRead);
          }

          if (filters.typeId) {
            notifications = notifications.filter(n => n.DnNotificationTypeId === filters.typeId);
          }

          if (filters.contactId) {
            notifications = notifications.filter(n => n.DnContactId === filters.contactId);
          }

          if (filters.deleted !== undefined) {
            notifications = notifications.filter(n => n.DnDelete === filters.deleted);
          }

          // Sort by CreatedOn descending (newest first)
          notifications.sort((a, b) => new Date(b.CreatedOn) - new Date(a.CreatedOn));

          resolve(notifications);
        };

        request.onerror = () => {
          const error = new Error(`Failed to get notifications: ${request.error}`);
          errorHandler.handle(error);
          reject(error);
        };
      });
    } catch (error) {
      errorHandler.handle(error);
      throw error;
    }
  }

  /**
   * Get unread count
   * @returns {Promise<number>} Number of unread notifications
   */
  async getUnreadCount() {
    try {
      await this.initialize();

      return new Promise((resolve, reject) => {
        const store = this.getStore('notifications');
        const index = store.index('DnIsRead');
        const request = index.count(IDBKeyRange.only(false));

        request.onsuccess = () => {
          resolve(request.result);
        };

        request.onerror = () => {
          const error = new Error(`Failed to get unread count: ${request.error}`);
          errorHandler.handle(error);
          reject(error);
        };
      });
    } catch (error) {
      errorHandler.handle(error);
      throw error;
    }
  }

  /**
   * Delete notification
   * @param {string} id - Notification ID
   * @returns {Promise<void>}
   */
  async deleteNotification(id) {
    try {
      await this.initialize();

      return new Promise((resolve, reject) => {
        const store = this.getStore('notifications', 'readwrite');
        const request = store.delete(id);

        request.onsuccess = () => {
          logger.debug(`Deleted notification: ${id}`);
          resolve();
        };

        request.onerror = () => {
          const error = new Error(`Failed to delete notification: ${request.error}`);
          errorHandler.handle(error);
          reject(error);
        };
      });
    } catch (error) {
      errorHandler.handle(error);
      throw error;
    }
  }

  /**
   * Delete notifications before a date
   * @param {string} beforeDate - ISO date string
   * @returns {Promise<number>} Number of deleted notifications
   */
  async deleteNotificationsBefore(beforeDate) {
    try {
      await this.initialize();

      return new Promise((resolve, reject) => {
        const store = this.getStore('notifications', 'readwrite');
        const index = store.index('CreatedOn');
        const range = IDBKeyRange.upperBound(beforeDate, true);
        const request = index.openCursor(range);
        let count = 0;

        request.onsuccess = (event) => {
          const cursor = event.target.result;
          if (cursor) {
            cursor.delete();
            count++;
            cursor.continue();
          } else {
            logger.info(`Deleted ${count} old notifications`);
            resolve(count);
          }
        };

        request.onerror = () => {
          const error = new Error(`Failed to delete old notifications: ${request.error}`);
          errorHandler.handle(error);
          reject(error);
        };
      });
    } catch (error) {
      errorHandler.handle(error);
      throw error;
    }
  }

  /**
   * Save notification types
   * @param {Array} types - Array of notification type objects
   * @returns {Promise<void>}
   */
  async saveNotificationTypes(types) {
    try {
      await this.initialize();

      return new Promise((resolve, reject) => {
        const transaction = this.db.transaction('notificationTypes', 'readwrite');
        const store = transaction.objectStore('notificationTypes');

        transaction.oncomplete = () => {
          logger.info(`Saved ${types.length} notification types`);
          resolve();
        };

        transaction.onerror = () => {
          const error = new Error(`Failed to save notification types: ${transaction.error}`);
          errorHandler.handle(error);
          reject(error);
        };

        types.forEach(type => {
          store.put(type);
        });
      });
    } catch (error) {
      errorHandler.handle(error);
      throw error;
    }
  }

  /**
   * Get all notification types
   * @returns {Promise<Array>} Array of notification types
   */
  async getNotificationTypes() {
    try {
      await this.initialize();

      return new Promise((resolve, reject) => {
        const store = this.getStore('notificationTypes');
        const request = store.getAll();

        request.onsuccess = () => {
          resolve(request.result || []);
        };

        request.onerror = () => {
          const error = new Error(`Failed to get notification types: ${request.error}`);
          errorHandler.handle(error);
          reject(error);
        };
      });
    } catch (error) {
      errorHandler.handle(error);
      throw error;
    }
  }

  /**
   * Save sync metadata
   * @param {string} key - Metadata key
   * @param {*} value - Metadata value
   * @returns {Promise<void>}
   */
  async saveSyncMetadata(key, value) {
    try {
      await this.initialize();

      return new Promise((resolve, reject) => {
        const store = this.getStore('syncMetadata', 'readwrite');
        const request = store.put({ key, value, timestamp: new Date().toISOString() });

        request.onsuccess = () => {
          logger.debug(`Saved sync metadata: ${key}`);
          resolve();
        };

        request.onerror = () => {
          const error = new Error(`Failed to save sync metadata: ${request.error}`);
          errorHandler.handle(error);
          reject(error);
        };
      });
    } catch (error) {
      errorHandler.handle(error);
      throw error;
    }
  }

  /**
   * Get sync metadata
   * @param {string} key - Metadata key
   * @returns {Promise<*>} Metadata value
   */
  async getSyncMetadata(key) {
    try {
      await this.initialize();

      return new Promise((resolve, reject) => {
        const store = this.getStore('syncMetadata');
        const request = store.get(key);

        request.onsuccess = () => {
          resolve(request.result?.value || null);
        };

        request.onerror = () => {
          const error = new Error(`Failed to get sync metadata: ${request.error}`);
          errorHandler.handle(error);
          reject(error);
        };
      });
    } catch (error) {
      errorHandler.handle(error);
      throw error;
    }
  }

  /**
   * Clear all data
   * @returns {Promise<void>}
   */
  async clearAll() {
    try {
      await this.initialize();

      return new Promise((resolve, reject) => {
        const transaction = this.db.transaction(['notifications', 'notificationTypes', 'syncMetadata'], 'readwrite');

        transaction.oncomplete = () => {
          logger.info('Cleared all database data');
          resolve();
        };

        transaction.onerror = () => {
          const error = new Error(`Failed to clear database: ${transaction.error}`);
          errorHandler.handle(error);
          reject(error);
        };

        transaction.objectStore('notifications').clear();
        transaction.objectStore('notificationTypes').clear();
        transaction.objectStore('syncMetadata').clear();
      });
    } catch (error) {
      errorHandler.handle(error);
      throw error;
    }
  }

  /**
   * Close database connection
   */
  close() {
    if (this.db) {
      this.db.close();
      this.db = null;
      this.isInitialized = false;
      logger.info('Database connection closed');
    }
  }
}

// Create singleton instance
export const dbManager = new DBManager();
