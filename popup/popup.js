/**
 * Popup UI logic for Creatio Notifications Extension
 */

// State
let currentFilter = 'all';
let currentTab = 'notifications';
let notifications = [];

// Initialize popup
document.addEventListener('DOMContentLoaded', async () => {
  await initializePopup();
  setupEventListeners();
  await loadNotifications();
  await updateConnectionStatus();
  await updateSyncStatus();
});

/**
 * Initialize popup
 */
async function initializePopup() {
  console.log('Initializing popup...');

  // Load settings
  await loadSettings();
}

/**
 * Setup event listeners
 */
function setupEventListeners() {
  // Tab switching
  document.querySelectorAll('.tab').forEach(tab => {
    tab.addEventListener('click', () => {
      const tabName = tab.dataset.tab;
      switchTab(tabName);
    });
  });

  // Filter buttons
  document.querySelectorAll('.filter-button').forEach(button => {
    button.addEventListener('click', () => {
      const filter = button.dataset.filter;
      setFilter(filter);
    });
  });

  // Header buttons
  document.getElementById('syncButton').addEventListener('click', handleSync);
  document.getElementById('settingsButton').addEventListener('click', openSettings);

  // Options buttons
  document.getElementById('deliveryMode')?.addEventListener('change', saveQuickOption);
  document.getElementById('notificationTimeout')?.addEventListener('change', saveQuickOption);
  document.getElementById('openFullSettings')?.addEventListener('click', openSettings);

  // Feedback buttons
  document.getElementById('openInstructions')?.addEventListener('click', openInstructions);
  document.getElementById('openFeedbackPage')?.addEventListener('click', openFeedbackPage);
  document.getElementById('createTestNotification')?.addEventListener('click', createTestNotification);
}

/**
 * Switch tab
 */
function switchTab(tabName) {
  currentTab = tabName;

  // Update tab buttons
  document.querySelectorAll('.tab').forEach(tab => {
    tab.classList.toggle('active', tab.dataset.tab === tabName);
  });

  // Update tab content
  document.querySelectorAll('.tab-content').forEach(content => {
    content.classList.remove('active');
  });

  const contentMap = {
    'notifications': 'notificationsTab',
    'options': 'optionsTab',
    'feedback': 'feedbackTab'
  };

  const activeContent = document.getElementById(contentMap[tabName]);
  if (activeContent) {
    activeContent.classList.add('active');
  }
}

/**
 * Set filter
 */
function setFilter(filter) {
  currentFilter = filter;

  // Update filter buttons
  document.querySelectorAll('.filter-button').forEach(button => {
    button.classList.toggle('active', button.dataset.filter === filter);
  });

  // Re-render notifications
  renderNotifications();
}

/**
 * Load notifications from background
 */
async function loadNotifications() {
  try {
    const response = await chrome.runtime.sendMessage({
      action: 'getNotifications',
      filters: {}
    });

    if (response.success) {
      notifications = response.notifications || [];
      renderNotifications();
      updateNotificationCount();
    }
  } catch (error) {
    console.error('Failed to load notifications:', error);
  }
}

/**
 * Render notifications list
 */
function renderNotifications() {
  const listContainer = document.getElementById('notificationsList');

  // Filter notifications
  let filtered = notifications;

  if (currentFilter === 'unread') {
    filtered = notifications.filter(n => !n.DnIsRead);
  } else if (currentFilter === 'read') {
    filtered = notifications.filter(n => n.DnIsRead);
  }

  // Sort by date (newest first)
  filtered.sort((a, b) => new Date(b.CreatedOn) - new Date(a.CreatedOn));

  // Render
  if (filtered.length === 0) {
    listContainer.innerHTML = `
      <div class="empty-state">
        <div class="empty-icon">📭</div>
        <p>No notifications to display</p>
      </div>
    `;
    return;
  }

  listContainer.innerHTML = filtered.map(notification => `
    <div class="notification-item ${notification.DnIsRead ? 'read' : 'unread'}"
         data-id="${notification.Id}">
      <div class="notification-header">
        <span class="notification-type">${notification.DnNotificationTypeName || 'Notification'}</span>
        <span class="notification-time">${formatDate(notification.CreatedOn)}</span>
      </div>
      <div class="notification-title">${escapeHtml(notification.DnTitle)}</div>
      <div class="notification-message">${escapeHtml(notification.DnMessage)}</div>
    </div>
  `).join('');

  // Add click handlers
  listContainer.querySelectorAll('.notification-item').forEach(item => {
    item.addEventListener('click', () => {
      const id = item.dataset.id;
      handleNotificationClick(id);
    });
  });
}

/**
 * Handle notification click
 */
async function handleNotificationClick(id) {
  const notification = notifications.find(n => n.Id === id);

  if (!notification) return;

  // Mark as read if unread
  if (!notification.DnIsRead) {
    await markAsRead(id);
  }

  // Open notification URL if available
  if (notification.DnSourceUrl) {
    const settings = await chrome.storage.sync.get('creatioUrl');
    if (settings.creatioUrl) {
      const url = settings.creatioUrl + notification.DnSourceUrl;
      chrome.tabs.create({ url });
    }
  }
}

/**
 * Mark notification as read
 */
async function markAsRead(id) {
  try {
    await chrome.runtime.sendMessage({
      action: 'markAsRead',
      id: id
    });

    // Update local state
    const notification = notifications.find(n => n.Id === id);
    if (notification) {
      notification.DnIsRead = true;
      notification.DnDateRead = new Date().toISOString();
    }

    // Re-render
    renderNotifications();
    updateNotificationCount();

  } catch (error) {
    console.error('Failed to mark as read:', error);
  }
}

/**
 * Update notification count badge
 */
function updateNotificationCount() {
  const unreadCount = notifications.filter(n => !n.DnIsRead).length;
  const badge = document.getElementById('notificationCount');

  if (badge) {
    badge.textContent = unreadCount;
    badge.style.display = unreadCount > 0 ? 'inline-block' : 'none';
  }
}

/**
 * Update connection status indicator
 */
async function updateConnectionStatus() {
  try {
    const response = await chrome.runtime.sendMessage({
      action: 'getConnectionState'
    });

    const statusIndicator = document.getElementById('connectionStatus');
    if (statusIndicator) {
      statusIndicator.className = `connection-status ${response.state || 'disconnected'}`;
    }
  } catch (error) {
    console.error('Failed to get connection status:', error);
  }
}

/**
 * Update sync status
 */
async function updateSyncStatus() {
  try {
    const result = await chrome.storage.local.get('lastSyncTimestamp');
    const timestamp = result.lastSyncTimestamp;

    const statusEl = document.getElementById('syncStatus');
    if (statusEl && timestamp) {
      statusEl.textContent = `Last sync: ${formatDate(timestamp)}`;
    }
  } catch (error) {
    console.error('Failed to get sync status:', error);
  }
}

/**
 * Handle sync button click
 */
async function handleSync() {
  const button = document.getElementById('syncButton');
  button.disabled = true;
  button.style.opacity = '0.5';

  try {
    await chrome.runtime.sendMessage({ action: 'syncNow' });
    await loadNotifications();
    await updateSyncStatus();

    // Visual feedback
    button.textContent = '✓';
    setTimeout(() => {
      button.textContent = '🔄';
    }, 1000);

  } catch (error) {
    console.error('Sync failed:', error);
    button.textContent = '✗';
    setTimeout(() => {
      button.textContent = '🔄';
    }, 1000);
  } finally {
    button.disabled = false;
    button.style.opacity = '1';
  }
}

/**
 * Load settings into options tab
 */
async function loadSettings() {
  try {
    const settings = await chrome.storage.sync.get([
      'deliveryMode',
      'notificationTimeout'
    ]);

    if (settings.deliveryMode) {
      const deliveryModeEl = document.getElementById('deliveryMode');
      if (deliveryModeEl) {
        deliveryModeEl.value = settings.deliveryMode;
      }
    }

    if (settings.notificationTimeout !== undefined) {
      const timeoutEl = document.getElementById('notificationTimeout');
      if (timeoutEl) {
        timeoutEl.value = settings.notificationTimeout;
      }
    }
  } catch (error) {
    console.error('Failed to load settings:', error);
  }
}

/**
 * Save quick option
 */
async function saveQuickOption(event) {
  const key = event.target.id;
  const value = event.target.value;

  try {
    await chrome.storage.sync.set({ [key]: parseInt(value) || value });
    console.log(`Saved ${key}:`, value);
  } catch (error) {
    console.error('Failed to save setting:', error);
  }
}

/**
 * Open settings page
 */
function openSettings() {
  chrome.runtime.openOptionsPage();
}

/**
 * Open instructions page
 */
function openInstructions() {
  chrome.tabs.create({
    url: chrome.runtime.getURL('pages/instructions.html')
  });
}

/**
 * Open feedback page
 */
function openFeedbackPage() {
  chrome.tabs.create({
    url: chrome.runtime.getURL('pages/feedback.html')
  });
}

/**
 * Create test notification
 */
async function createTestNotification() {
  const button = document.getElementById('createTestNotification');
  button.disabled = true;
  button.textContent = '⏳ Creating...';

  try {
    const response = await chrome.runtime.sendMessage({
      action: 'createTestNotification',
      data: {
        title: 'Тестове повідомлення Віза',
        message: 'Це тестове повідомлення типу "Віза". Воно демонструє як працює розширення. Ви можете натиснути на нього щоб відкрити пов\'язану сторінку в Creatio.',
        typeId: 'ead36165-7815-45d1-9805-1faa47de504a',
        typeName: 'Visa',
        sourceUrl: '/0/CardModule/Test',
        priority: 1
      }
    });

    if (response.success) {
      button.textContent = '✅ Created!';

      // Reload notifications
      await loadNotifications();

      // Switch to notifications tab
      switchTab('notifications');

      setTimeout(() => {
        button.textContent = '🧪 Create Test Notification';
        button.disabled = false;
      }, 2000);
    } else {
      throw new Error(response.error || 'Failed to create test notification');
    }

  } catch (error) {
    console.error('Failed to create test notification:', error);
    button.textContent = '❌ Error!';

    setTimeout(() => {
      button.textContent = '🧪 Create Test Notification';
      button.disabled = false;
    }, 2000);
  }
}

/**
 * Format date to relative time
 */
function formatDate(dateString) {
  const date = new Date(dateString);
  const now = new Date();
  const diff = now - date;

  // Less than 1 minute
  if (diff < 60000) {
    return 'Just now';
  }

  // Less than 1 hour
  if (diff < 3600000) {
    const minutes = Math.floor(diff / 60000);
    return `${minutes} min ago`;
  }

  // Less than 24 hours
  if (diff < 86400000) {
    const hours = Math.floor(diff / 3600000);
    return `${hours} hour${hours > 1 ? 's' : ''} ago`;
  }

  // More than 24 hours
  return date.toLocaleDateString('en-GB', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric'
  });
}

/**
 * Escape HTML special characters
 */
function escapeHtml(text) {
  const map = {
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#039;'
  };
  return (text || '').replace(/[&<>"']/g, m => map[m]);
}

// Refresh notifications every 10 seconds
setInterval(async () => {
  if (currentTab === 'notifications') {
    await loadNotifications();
    await updateConnectionStatus();
    await updateSyncStatus();
  }
}, 10000);
