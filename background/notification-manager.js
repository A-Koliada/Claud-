/**
 * Notification Manager - Universal dispatcher for notifications
 * Chooses between mini window and system notification based on settings
 * Part of PROMPT 3 implementation
 */

import { createMiniWindow, cancelBringToFront as cancelWindowBringToFront, closeAllMiniWindows } from './window-notifier.js';
import { showSystemNotification, cancelBringToFront as cancelSystemBringToFront, cleanupNotificationConfig, closeAllSystemNotifications } from './system-notifier.js';

/**
 * Notification Manager Class
 */
export class NotificationManager {
  constructor() {
    this.activeNotifications = new Map(); // notificationId -> { type, windowId/systemId, config }
  }

  /**
   * Show notification (auto-selects mode from settings)
   * @param {Object} notification - Notification from Creatio
   * @returns {Promise<any>} - Window ID or Notification ID
   */
  async showNotification(notification) {
    try {
      // 1. Get settings
      const settings = await chrome.storage.sync.get([
        'deliveryMode',
        'notificationTimeout',
        'bringToFrontInterval',
        'repeatCount',
        'notificationColors',
        'notificationTypesEnabled'
      ]);

      // 2. Check if notification type is enabled
      const typeName = this.getTypeName(notification.DnNotificationTypeId);
      if (settings.notificationTypesEnabled && !settings.notificationTypesEnabled[typeName]) {
        console.log(`[NotificationManager] Type ${typeName} is disabled, skipping`);
        return null;
      }

      // 3. Build config
      const config = this.buildConfig(notification, settings);

      // 4. Choose delivery mode
      const mode = settings.deliveryMode || 'miniWindow';

      let result;
      if (mode === 'miniWindow') {
        result = await createMiniWindow(config);
        this.activeNotifications.set(notification.Id, {
          type: 'window',
          windowId: result,
          config: config
        });
      } else {
        result = await showSystemNotification(config);
        this.activeNotifications.set(notification.Id, {
          type: 'system',
          systemId: result,
          config: config
        });
      }

      console.log(`[NotificationManager] Notification shown: ${notification.Id} in ${mode} mode`);

      return result;
    } catch (error) {
      console.error('[NotificationManager] Failed to show notification:', error);
      throw error;
    }
  }

  /**
   * Build notification config from Creatio notification and settings
   */
  buildConfig(notification, settings) {
    const typeName = this.getTypeName(notification.DnNotificationTypeId);
    const typeEmoji = this.getTypeEmoji(typeName);

    // Get custom color or use default
    const defaultColors = {
      visa: '#E91E63',
      reminder: '#FFB800',
      system: '#FF4013',
      email: '#00B4D8',
      custom: '#9D4EDD',
      esn: '#29BB74'
    };

    const typeColor = settings.notificationColors?.[typeName] || defaultColors[typeName] || '#999999';

    return {
      id: notification.Id,
      title: notification.DnTitle,
      message: notification.DnMessage,
      type: typeName,
      typeEmoji: typeEmoji,
      typeColor: typeColor,
      createdOn: notification.CreatedOn,
      sourceUrl: notification.DnSourceUrl || '',
      isVisa: typeName === 'visa',
      visaOptions: ['Positive', 'Negative', 'Canceled'],
      autoCloseTimeout: settings.notificationTimeout || 0,
      repeatCount: settings.repeatCount === 'Infinity' ? Infinity : (parseInt(settings.repeatCount) || 3),
      currentShowCount: 0,
      bringToFrontInterval: settings.bringToFrontInterval || 20
    };
  }

  /**
   * Get type name from type ID
   */
  getTypeName(typeId) {
    const typeMap = {
      'ead36165-7815-45d1-9805-1faa47de504a': 'visa',
      '337065ba-e6e6-4086-b493-0f6de115bc7a': 'reminder',
      '7e1bf266-2e6b-49a5-982b-4ae407f3ae26': 'system',
      '8ebcc160-7a78-444b-8904-0a78348a5141': 'email',
      'ae6c7636-32fd-4548-91a7-1784a28e7f9e': 'custom',
      'fa41b6a0-eafd-4bb9-a913-aa74000b46f6': 'esn'
    };
    return typeMap[typeId] || 'custom';
  }

  /**
   * Get emoji for type
   */
  getTypeEmoji(typeName) {
    const emojiMap = {
      'visa': '✍️',
      'reminder': '🔔',
      'system': '⚙️',
      'email': '📧',
      'custom': '⭐',
      'esn': '💬'
    };
    return emojiMap[typeName] || '📌';
  }

  /**
   * Close notification by ID
   * @param {string} notificationId - Notification ID
   */
  async closeNotification(notificationId) {
    const active = this.activeNotifications.get(notificationId);

    if (!active) {
      console.warn(`[NotificationManager] Notification ${notificationId} not found in active list`);
      return;
    }

    try {
      if (active.type === 'window') {
        await chrome.windows.remove(active.windowId);
        cancelWindowBringToFront(active.windowId);
      } else {
        await chrome.notifications.clear(active.systemId);
        await cleanupNotificationConfig(active.systemId);
      }

      this.activeNotifications.delete(notificationId);
      console.log(`[NotificationManager] Notification ${notificationId} closed`);
    } catch (error) {
      console.error(`[NotificationManager] Error closing notification ${notificationId}:`, error);
    }
  }

  /**
   * Close all active notifications
   */
  async closeAllNotifications() {
    try {
      await closeAllMiniWindows();
      await closeAllSystemNotifications();
      this.activeNotifications.clear();
      console.log('[NotificationManager] All notifications closed');
    } catch (error) {
      console.error('[NotificationManager] Error closing all notifications:', error);
    }
  }

  /**
   * Get list of active notification IDs
   */
  getActiveNotifications() {
    return Array.from(this.activeNotifications.keys());
  }

  /**
   * Check if notification is active
   */
  isActive(notificationId) {
    return this.activeNotifications.has(notificationId);
  }
}

// Export singleton instance
export const notificationManager = new NotificationManager();
