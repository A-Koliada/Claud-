/**
 * Service Worker for Creatio Notifications Extension
 * Main background script that coordinates all extension functionality
 */

import { eventBus } from './event-bus.js';
import { logger } from '../utils/logger.js';
import { errorHandler } from '../utils/error-handler.js';
import { dbManager } from '../storage/db-manager.js';
import { settingsStore } from '../storage/settings-store.js';
import { cacheManager } from '../storage/cache-manager.js';
import { migrationManager } from '../storage/migrations.js';
import { generateUUID } from '../utils/helpers.js';

// Global state
let isInitialized = false;
let syncInProgress = false;

/**
 * Initialize extension on install
 */
chrome.runtime.onInstalled.addListener(async (details) => {
  try {
    logger.info('Extension installed/updated', details);

    if (details.reason === 'install') {
      // First time installation
      await handleFirstInstall();
    } else if (details.reason === 'update') {
      // Update from previous version
      await handleUpdate(details.previousVersion);
    }

    // Initialize extension
    await initializeExtension();

  } catch (error) {
    errorHandler.handle(error, { context: 'onInstalled' });
  }
});

/**
 * Initialize extension on browser startup
 */
chrome.runtime.onStartup.addListener(async () => {
  try {
    logger.info('Extension started');
    await initializeExtension();
  } catch (error) {
    errorHandler.handle(error, { context: 'onStartup' });
  }
});

/**
 * Handle first installation
 */
async function handleFirstInstall() {
  try {
    // Initialize default settings
    await settingsStore.initialize();

    // Initialize database
    await dbManager.initialize();

    // Load default notification types
    await loadDefaultNotificationTypes();

    // Open instructions page
    chrome.tabs.create({
      url: chrome.runtime.getURL('pages/instructions.html')
    });

    logger.info('First install completed');
  } catch (error) {
    errorHandler.handle(error, { context: 'First install' });
  }
}

/**
 * Handle extension update
 */
async function handleUpdate(previousVersion) {
  try {
    logger.info(`Updating from version ${previousVersion}`);

    // Run migrations
    await migrationManager.runMigrations(previousVersion);

    logger.info('Update completed');
  } catch (error) {
    errorHandler.handle(error, { context: 'Update' });
  }
}

/**
 * Initialize extension
 */
async function initializeExtension() {
  if (isInitialized) {
    logger.debug('Extension already initialized');
    return;
  }

  try {
    logger.info('Initializing extension...');

    // Initialize logger
    await logger.initialize();

    // Initialize database
    await dbManager.initialize();

    // Initialize settings
    await settingsStore.initialize();

    // Restore connection state
    const connectionState = await cacheManager.getConnectionState();
    await updateConnectionUI(connectionState.state);

    // Start periodic sync
    startPeriodicSync();

    // Set up event listeners
    setupEventListeners();

    isInitialized = true;
    logger.info('Extension initialized successfully');

    eventBus.emit('extension:initialized');

  } catch (error) {
    errorHandler.handle(error, { context: 'Initialize extension' });
  }
}

/**
 * Load default notification types
 */
async function loadDefaultNotificationTypes() {
  const types = [
    { Id: 'ead36165-7815-45d1-9805-1faa47de504a', DnName: 'Visa', emoji: '✍️' },
    { Id: '337065ba-e6e6-4086-b493-0f6de115bc7a', DnName: 'Reminder', emoji: '🔔' },
    { Id: '7e1bf266-2e6b-49a5-982b-4ae407f3ae26', DnName: 'System', emoji: '⚙️' },
    { Id: '8ebcc160-7a78-444b-8904-0a78348a5141', DnName: 'Email', emoji: '📧' },
    { Id: 'ae6c7636-32fd-4548-91a7-1784a28e7f9e', DnName: 'Custom', emoji: '⭐' },
    { Id: 'fa41b6a0-eafd-4bb9-a913-aa74000b46f6', DnName: 'ESN', emoji: '💬' }
  ];

  await dbManager.saveNotificationTypes(types);
  logger.info('Default notification types loaded');
}

/**
 * Start periodic synchronization
 */
function startPeriodicSync() {
  // Create alarm for periodic sync every 30 seconds
  chrome.alarms.create('periodicSync', {
    periodInMinutes: 0.5
  });

  logger.info('Periodic sync started');
}

/**
 * Set up event listeners
 */
function setupEventListeners() {
  // Alarm listener for periodic sync
  chrome.alarms.onAlarm.addListener(handleAlarm);

  // Message listener from popup/options
  chrome.runtime.onMessage.addListener(handleMessage);

  // Settings change listener
  settingsStore.addListener(handleSettingsChange);

  // Event bus listeners
  eventBus.on('notification:new', handleNewNotification);
  eventBus.on('connection:stateChanged', handleConnectionStateChange);

  logger.debug('Event listeners set up');
}

/**
 * Handle alarm events
 */
async function handleAlarm(alarm) {
  if (alarm.name === 'periodicSync') {
    await performPeriodicSync();
  }
}

/**
 * Perform periodic synchronization
 */
async function performPeriodicSync() {
  if (syncInProgress) {
    logger.debug('Sync already in progress, skipping');
    return;
  }

  try {
    syncInProgress = true;

    // Check connection state
    const connectionState = await cacheManager.getConnectionState();
    if (connectionState.state !== 'connected') {
      logger.debug('Not connected, skipping sync');
      return;
    }

    logger.debug('Starting periodic sync');

    // This will be implemented with Creatio API
    // For now, just update timestamp
    await cacheManager.setLastSyncTimestamp(new Date().toISOString());

    eventBus.emit('sync:complete', {
      timestamp: Date.now()
    });

  } catch (error) {
    errorHandler.handle(error, { context: 'Periodic sync' });
    eventBus.emit('sync:error', { error });
  } finally {
    syncInProgress = false;
  }
}

/**
 * Handle messages from other parts of extension
 */
function handleMessage(message, sender, sendResponse) {
  logger.debug('Message received', { action: message.action, sender: sender.id });

  // Handle async messages
  (async () => {
    try {
      let response;

      switch (message.action) {
        case 'syncNow':
          await performPeriodicSync();
          response = { success: true };
          break;

        case 'getNotifications':
          response = await getNotifications(message.filters);
          break;

        case 'updateNotification':
          await updateNotification(message.data);
          response = { success: true };
          break;

        case 'deleteNotification':
          await deleteNotification(message.id);
          response = { success: true };
          break;

        case 'markAsRead':
          await markAsRead(message.id);
          response = { success: true };
          break;

        case 'markAsUnread':
          await markAsUnread(message.id);
          break;

        case 'testConnection':
          response = await testConnection();
          break;

        case 'getConnectionState':
          response = await cacheManager.getConnectionState();
          break;

        case 'createTestNotification':
          response = await createTestNotification(message.data);
          break;

        default:
          logger.warn(`Unknown action: ${message.action}`);
          response = { error: 'Unknown action' };
      }

      sendResponse(response);

    } catch (error) {
      errorHandler.handle(error, { context: `Handle message: ${message.action}` });
      sendResponse({ error: error.message });
    }
  })();

  // Return true to indicate async response
  return true;
}

/**
 * Get notifications with filters
 */
async function getNotifications(filters = {}) {
  try {
    const notifications = await dbManager.getNotifications(filters);
    return { success: true, notifications };
  } catch (error) {
    errorHandler.handle(error);
    return { success: false, error: error.message };
  }
}

/**
 * Update notification
 */
async function updateNotification(data) {
  try {
    const { id, changes } = data;
    const notification = await dbManager.getNotification(id);

    if (!notification) {
      throw new Error('Notification not found');
    }

    const updated = { ...notification, ...changes };
    await dbManager.saveNotification(updated);

    eventBus.emit('notification:updated', { id, changes });

    // Update badge count
    await updateBadgeCount();

  } catch (error) {
    errorHandler.handle(error);
    throw error;
  }
}

/**
 * Delete notification
 */
async function deleteNotification(id) {
  try {
    await dbManager.deleteNotification(id);
    eventBus.emit('notification:deleted', { id });

    // Update badge count
    await updateBadgeCount();

  } catch (error) {
    errorHandler.handle(error);
    throw error;
  }
}

/**
 * Mark notification as read
 */
async function markAsRead(id) {
  try {
    const notification = await dbManager.getNotification(id);

    if (!notification) {
      throw new Error('Notification not found');
    }

    notification.DnIsRead = true;
    notification.DnDateRead = new Date().toISOString();
    await dbManager.saveNotification(notification);

    eventBus.emit('notification:read', { id });

    // Update badge count
    await updateBadgeCount();

  } catch (error) {
    errorHandler.handle(error);
    throw error;
  }
}

/**
 * Mark notification as unread
 */
async function markAsUnread(id) {
  try {
    const notification = await dbManager.getNotification(id);

    if (!notification) {
      throw new Error('Notification not found');
    }

    notification.DnIsRead = false;
    notification.DnDateRead = null;
    await dbManager.saveNotification(notification);

    eventBus.emit('notification:unread', { id });

    // Update badge count
    await updateBadgeCount();

  } catch (error) {
    errorHandler.handle(error);
    throw error;
  }
}

/**
 * Test connection to Creatio
 */
async function testConnection() {
  try {
    const settings = await settingsStore.getMultiple(['creatioUrl', 'contactId']);

    if (!settings.creatioUrl) {
      return { success: false, error: 'Creatio URL not configured' };
    }

    // This will be implemented with actual Creatio API call
    // For now, just return success if URL is set
    await cacheManager.setConnectionState('connected');
    await updateConnectionUI('connected');

    return { success: true, message: 'Connected successfully' };

  } catch (error) {
    await cacheManager.setConnectionState('error', error.message);
    await updateConnectionUI('error');

    return { success: false, error: error.message };
  }
}

/**
 * Create test notification (for testing purposes)
 */
async function createTestNotification(data) {
  try {
    const notification = {
      Id: generateUUID(),
      CreatedOn: new Date().toISOString(),
      ModifiedOn: new Date().toISOString(),
      DnTitle: data.title || 'Test Notification',
      DnMessage: data.message || 'This is a test notification from the extension.',
      DnNotificationTypeId: data.typeId || 'ead36165-7815-45d1-9805-1faa47de504a', // Visa
      DnNotificationTypeName: data.typeName || 'Visa',
      DnSourceUrl: data.sourceUrl || '/0/CardModule/Test',
      DnContactId: (await settingsStore.get('contactId')) || generateUUID(),
      DnIsRead: false,
      DnDateRead: null,
      DnPriority: data.priority || 1,
      DnDelete: false,
      DnVisaPositive: false,
      DnVisaNegative: false,
      DnVisaCanceled: false,
      _syncStatus: 'test',
      _showCount: 0
    };

    // Save to database
    await dbManager.saveNotification(notification);

    // Emit event for new notification
    eventBus.emit('notification:new', notification);

    // Show notification popup
    await showNotificationPopup(notification);

    // Update badge count
    await updateBadgeCount();

    logger.info('Test notification created', notification);

    return { success: true, notification };

  } catch (error) {
    errorHandler.handle(error);
    return { success: false, error: error.message };
  }
}

/**
 * Show notification popup
 */
async function showNotificationPopup(notification) {
  try {
    const settings = await settingsStore.get('deliveryMode', 'miniWindow');

    if (settings === 'miniWindow') {
      // Create mini window
      await chrome.windows.create({
        url: chrome.runtime.getURL('pages/notification-popup.html') + '?id=' + notification.Id,
        type: 'popup',
        width: 400,
        height: 300,
        focused: true
      });
    } else {
      // Create system notification
      await chrome.notifications.create(notification.Id, {
        type: 'basic',
        iconUrl: chrome.runtime.getURL('assets/icons/icon-128.png'),
        title: notification.DnTitle,
        message: notification.DnMessage,
        priority: 2
      });
    }

    logger.info('Notification popup shown', { id: notification.Id });

  } catch (error) {
    errorHandler.handle(error);
  }
}

/**
 * Handle new notification
 */
async function handleNewNotification(notification) {
  logger.info('New notification received', { id: notification.Id });

  // Show popup if not already shown
  if (notification._showCount === 0) {
    await showNotificationPopup(notification);
  }

  // Update badge count
  await updateBadgeCount();
}

/**
 * Handle connection state change
 */
async function handleConnectionStateChange(data) {
  logger.info('Connection state changed', data);
  await updateConnectionUI(data.state);
}

/**
 * Handle settings change
 */
function handleSettingsChange(changes) {
  logger.debug('Settings changed', changes);
  eventBus.emit('settings:changed', changes);
}

/**
 * Update connection UI (icon and badge)
 */
async function updateConnectionUI(state) {
  try {
    // Update icon based on state
    const iconPath = {
      'disconnected': 'assets/icons/icon-16.png',
      'connecting': 'assets/icons/icon-16.png',
      'connected': 'assets/icons/icon-16.png',
      'error': 'assets/icons/icon-16.png'
    };

    await chrome.action.setIcon({
      path: iconPath[state] || iconPath.disconnected
    });

    // Update badge
    if (state === 'connected') {
      await updateBadgeCount();
    } else if (state === 'error') {
      await chrome.action.setBadgeText({ text: '!' });
      await chrome.action.setBadgeBackgroundColor({ color: '#F44336' });
    } else if (state === 'connecting') {
      await chrome.action.setBadgeText({ text: '...' });
      await chrome.action.setBadgeBackgroundColor({ color: '#FFC107' });
    } else {
      await chrome.action.setBadgeText({ text: '' });
    }

  } catch (error) {
    errorHandler.handle(error);
  }
}

/**
 * Update badge count with unread notifications
 */
async function updateBadgeCount() {
  try {
    const count = await dbManager.getUnreadCount();
    const badgeText = count > 99 ? '99+' : String(count);

    await chrome.action.setBadgeText({ text: badgeText || '' });
    await chrome.action.setBadgeBackgroundColor({ color: '#F44336' });

    eventBus.emit('badge:updated', { count });

  } catch (error) {
    errorHandler.handle(error);
  }
}

// Initialize on load
initializeExtension();

logger.info('Service Worker loaded');
