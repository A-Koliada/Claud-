/**
 * System Notifier - Creates OS native notifications
 * Part of PROMPT 3 implementation
 */

// Store notification configs for event handling
const notificationConfigs = new Map();

// Active intervals for bring-to-front feature
const activeIntervals = new Map();

/**
 * Creates a system notification (OS native)
 * @param {Object} config - Notification configuration
 * @returns {Promise<string>} - Notification ID
 */
export async function showSystemNotification(config) {
  try {
    // 1. Build notification options
    const options = {
      type: 'basic',
      iconUrl: chrome.runtime.getURL('assets/icons/icon-128.png'),
      title: `${config.typeEmoji} ${config.title}`,
      message: config.message,
      contextMessage: formatDate(config.createdOn),
      priority: config.type === 'visa' ? 2 : 1, // High priority for Visa
      requireInteraction: config.autoCloseTimeout === 0, // Don't auto-close if 0
      silent: false
    };

    // 2. Add buttons based on type
    if (config.isVisa) {
      // Visa notifications - voting options
      options.buttons = [
        { title: '✓ Positive' },
        { title: '✗ Negative' },
        { title: '⏸ Canceled' }
      ];
    } else {
      // Standard notifications
      options.buttons = [
        { title: '✓ Done' },
        { title: '🗑 Delete' }
      ];
    }

    // 3. Create notification
    const notificationId = `notif-${config.id}`;

    await chrome.notifications.create(notificationId, options);

    console.log(`[SystemNotifier] System notification created: ${notificationId}`);

    // 4. Store config for event handling
    await storeNotificationConfig(notificationId, config);

    // 5. Auto-close timer (if configured)
    if (config.autoCloseTimeout > 0) {
      scheduleAutoClose(notificationId, config.autoCloseTimeout);
    }

    // 6. Bring to front (repeat shows)
    if (config.currentShowCount < config.repeatCount || config.repeatCount === Infinity) {
      scheduleBringToFront(notificationId, config);
    }

    return notificationId;
  } catch (error) {
    console.error('[SystemNotifier] Failed to create system notification:', error);
    throw error;
  }
}

/**
 * Store notification config for event handling
 */
async function storeNotificationConfig(notificationId, config) {
  notificationConfigs.set(notificationId, config);

  // Also store in chrome.storage for persistence
  try {
    const { systemNotifications } = await chrome.storage.local.get('systemNotifications');
    const notifications = systemNotifications || {};
    notifications[notificationId] = config;
    await chrome.storage.local.set({ systemNotifications: notifications });
  } catch (error) {
    console.error('[SystemNotifier] Failed to store notification config:', error);
  }
}

/**
 * Get notification config
 * @param {string} notificationId - Notification ID
 * @returns {Promise<Object|null>} - Config or null
 */
export async function getNotificationConfig(notificationId) {
  // Try from Map first
  if (notificationConfigs.has(notificationId)) {
    return notificationConfigs.get(notificationId);
  }

  // Try from storage
  try {
    const { systemNotifications } = await chrome.storage.local.get('systemNotifications');
    return systemNotifications?.[notificationId] || null;
  } catch (error) {
    console.error('[SystemNotifier] Failed to get notification config:', error);
    return null;
  }
}

/**
 * Format date for context message
 */
function formatDate(isoString) {
  const date = new Date(isoString);
  return date.toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  });
}

/**
 * Schedule auto-close timer
 */
function scheduleAutoClose(notificationId, timeoutSeconds) {
  setTimeout(async () => {
    try {
      await chrome.notifications.clear(notificationId);
      console.log(`[SystemNotifier] Auto-closed notification ${notificationId}`);

      // Cleanup config
      notificationConfigs.delete(notificationId);
    } catch (error) {
      console.debug(`[SystemNotifier] Notification ${notificationId} already closed`);
    }
  }, timeoutSeconds * 1000);
}

/**
 * Schedule bring-to-front (re-show notification)
 */
function scheduleBringToFront(notificationId, config) {
  const intervalSeconds = config.bringToFrontInterval;

  const intervalId = setInterval(async () => {
    // Check if notification still exists
    const exists = await checkNotificationExists(notificationId);

    if (!exists) {
      clearInterval(intervalId);
      activeIntervals.delete(notificationId);
      return;
    }

    // Update show count
    config.currentShowCount++;

    // Check limit
    if (config.currentShowCount >= config.repeatCount && config.repeatCount !== Infinity) {
      clearInterval(intervalId);
      activeIntervals.delete(notificationId);
      console.log(`[SystemNotifier] Reached repeat limit for ${notificationId}`);
      return;
    }

    // "Bring to front" - update notification with high priority
    try {
      await chrome.notifications.update(notificationId, {
        priority: 2
      });
      console.log(`[SystemNotifier] Brought notification ${notificationId} to front`);
    } catch (error) {
      clearInterval(intervalId);
      activeIntervals.delete(notificationId);
      console.debug(`[SystemNotifier] Failed to bring to front:`, error);
    }
  }, intervalSeconds * 1000);

  // Store interval ID
  activeIntervals.set(notificationId, intervalId);
}

/**
 * Check if notification exists
 */
async function checkNotificationExists(notificationId) {
  return new Promise((resolve) => {
    chrome.notifications.getAll((notifications) => {
      resolve(notifications.hasOwnProperty(notificationId));
    });
  });
}

/**
 * Cancel bring-to-front for a notification
 */
export function cancelBringToFront(notificationId) {
  const intervalId = activeIntervals.get(notificationId);
  if (intervalId) {
    clearInterval(intervalId);
    activeIntervals.delete(notificationId);
    console.log(`[SystemNotifier] Cancelled bring-to-front for ${notificationId}`);
  }
}

/**
 * Cleanup notification config after close
 */
export async function cleanupNotificationConfig(notificationId) {
  notificationConfigs.delete(notificationId);
  cancelBringToFront(notificationId);

  try {
    const { systemNotifications } = await chrome.storage.local.get('systemNotifications');
    if (systemNotifications && systemNotifications[notificationId]) {
      delete systemNotifications[notificationId];
      await chrome.storage.local.set({ systemNotifications });
    }
  } catch (error) {
    console.error('[SystemNotifier] Failed to cleanup config:', error);
  }
}

/**
 * Close all system notifications
 */
export async function closeAllSystemNotifications() {
  return new Promise((resolve) => {
    chrome.notifications.getAll(async (notifications) => {
      const notificationIds = Object.keys(notifications);

      for (const notificationId of notificationIds) {
        try {
          await chrome.notifications.clear(notificationId);
          await cleanupNotificationConfig(notificationId);
        } catch (error) {
          console.debug(`[SystemNotifier] Failed to close ${notificationId}:`, error);
        }
      }

      console.log('[SystemNotifier] Closed all system notifications');
      resolve();
    });
  });
}
