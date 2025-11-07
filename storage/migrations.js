/**
 * Database migrations for Creatio Notifications Extension
 * Handles version upgrades and data migrations
 */

import { logger } from '../utils/logger.js';
import { errorHandler } from '../utils/error-handler.js';
import { dbManager } from './db-manager.js';

const CURRENT_VERSION = '1.0.1';
const MIGRATION_KEY = 'migrationVersion';

class MigrationManager {
  constructor() {
    this.migrations = [
      {
        version: '1.0.0',
        description: 'Initial database schema',
        migrate: this.migrateToV1_0_0.bind(this)
      },
      {
        version: '1.0.1',
        description: 'Add local metadata fields',
        migrate: this.migrateToV1_0_1.bind(this)
      }
    ];
  }

  /**
   * Run all pending migrations
   * @param {string} previousVersion - Previous extension version
   * @returns {Promise<void>}
   */
  async runMigrations(previousVersion = '0.0.0') {
    try {
      logger.info(`Running migrations from ${previousVersion} to ${CURRENT_VERSION}`);

      // Get last migration version
      const lastMigrationVersion = await dbManager.getSyncMetadata(MIGRATION_KEY) || '0.0.0';

      // Find and run pending migrations
      for (const migration of this.migrations) {
        if (this.compareVersions(migration.version, lastMigrationVersion) > 0) {
          logger.info(`Running migration: ${migration.version} - ${migration.description}`);
          await migration.migrate();
          await dbManager.saveSyncMetadata(MIGRATION_KEY, migration.version);
          logger.info(`Migration ${migration.version} completed`);
        }
      }

      logger.info('All migrations completed successfully');
    } catch (error) {
      errorHandler.handle(error, { context: 'Run migrations' });
      throw error;
    }
  }

  /**
   * Migration to version 1.0.0 (Initial)
   * @returns {Promise<void>}
   */
  async migrateToV1_0_0() {
    // Initial setup - database schema created by db-manager
    logger.info('Migration 1.0.0: Initial database schema created');
  }

  /**
   * Migration to version 1.0.1
   * @returns {Promise<void>}
   */
  async migrateToV1_0_1() {
    try {
      // Add local metadata fields to existing notifications
      const notifications = await dbManager.getNotifications();

      for (const notification of notifications) {
        if (!notification._localModifiedOn) {
          notification._localModifiedOn = notification.ModifiedOn || new Date().toISOString();
        }
        if (!notification._syncStatus) {
          notification._syncStatus = 'synced';
        }
        if (notification._showCount === undefined) {
          notification._showCount = 0;
        }

        await dbManager.saveNotification(notification);
      }

      logger.info(`Migration 1.0.1: Updated ${notifications.length} notifications with metadata`);
    } catch (error) {
      logger.error('Migration 1.0.1 failed', error);
      throw error;
    }
  }

  /**
   * Compare version strings
   * @param {string} v1 - Version 1
   * @param {string} v2 - Version 2
   * @returns {number} -1 if v1 < v2, 0 if equal, 1 if v1 > v2
   */
  compareVersions(v1, v2) {
    const parts1 = v1.split('.').map(Number);
    const parts2 = v2.split('.').map(Number);

    for (let i = 0; i < Math.max(parts1.length, parts2.length); i++) {
      const part1 = parts1[i] || 0;
      const part2 = parts2[i] || 0;

      if (part1 > part2) return 1;
      if (part1 < part2) return -1;
    }

    return 0;
  }

  /**
   * Get current migration version
   * @returns {Promise<string>} Current migration version
   */
  async getCurrentVersion() {
    try {
      return await dbManager.getSyncMetadata(MIGRATION_KEY) || '0.0.0';
    } catch (error) {
      errorHandler.handle(error, { context: 'Get current migration version' });
      return '0.0.0';
    }
  }

  /**
   * Check if migrations are needed
   * @returns {Promise<boolean>} True if migrations needed
   */
  async needsMigration() {
    try {
      const currentVersion = await this.getCurrentVersion();
      return this.compareVersions(CURRENT_VERSION, currentVersion) > 0;
    } catch (error) {
      errorHandler.handle(error, { context: 'Check migrations needed' });
      return false;
    }
  }

  /**
   * Backup data before migration (export to JSON)
   * @returns {Promise<string>} Backup JSON string
   */
  async backupData() {
    try {
      const notifications = await dbManager.getNotifications();
      const types = await dbManager.getNotificationTypes();

      const backup = {
        timestamp: new Date().toISOString(),
        version: await this.getCurrentVersion(),
        notifications,
        types
      };

      logger.info('Data backup created');
      return JSON.stringify(backup);
    } catch (error) {
      errorHandler.handle(error, { context: 'Backup data' });
      throw error;
    }
  }

  /**
   * Restore data from backup
   * @param {string} backupJson - Backup JSON string
   * @returns {Promise<void>}
   */
  async restoreData(backupJson) {
    try {
      const backup = JSON.parse(backupJson);

      // Clear existing data
      await dbManager.clearAll();

      // Restore notifications
      if (backup.notifications && backup.notifications.length > 0) {
        await dbManager.saveNotifications(backup.notifications);
      }

      // Restore types
      if (backup.types && backup.types.length > 0) {
        await dbManager.saveNotificationTypes(backup.types);
      }

      logger.info('Data restored from backup');
    } catch (error) {
      errorHandler.handle(error, { context: 'Restore data' });
      throw error;
    }
  }

  /**
   * Reset all data and migrations
   * @returns {Promise<void>}
   */
  async reset() {
    try {
      await dbManager.clearAll();
      await chrome.storage.local.clear();
      await chrome.storage.sync.clear();
      logger.info('All data and migrations reset');
    } catch (error) {
      errorHandler.handle(error, { context: 'Reset data' });
      throw error;
    }
  }
}

// Create singleton instance
export const migrationManager = new MigrationManager();
