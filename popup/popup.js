/**
 * Popup UI logic for Creatio Notifications Extension
 * Enhanced version with new design from PROMPT 2
 */

// ===== STATE =====
let currentFilter = 'all';
let currentTab = 'notifications';
let currentTypeFilter = 'all';
let notifications = [];
let selectedRating = 0;

// ===== INITIALIZATION =====
document.addEventListener('DOMContentLoaded', async () => {
  await initializePopup();
  setupEventListeners();
  await loadNotifications();
  await updateConnectionStatus();
  startAutoRefresh();
});

async function initializePopup() {
  console.log('Initializing popup with new design...');
  await loadSettings();
}

// ===== EVENT LISTENERS =====
function setupEventListeners() {
  // Tab switching
  document.querySelectorAll('.nav-tab').forEach(tab => {
    tab.addEventListener('click', () => {
      const tabName = tab.dataset.tab;
      switchTab(tabName);
    });
  });

  // Filter buttons
  document.querySelectorAll('.filter-option').forEach(button => {
    button.addEventListener('click', () => {
      const filter = button.dataset.filter;
      setFilter(filter);
    });
  });

  // Type filter dropdown
  const typeFilter = document.getElementById('typeFilter');
  if (typeFilter) {
    typeFilter.addEventListener('change', (e) => {
      currentTypeFilter = e.target.value;
      renderNotifications();
    });
  }

  // Header buttons
  const syncButton = document.getElementById('syncButton');
  if (syncButton) {
    syncButton.addEventListener('click', handleSync);
  }

  const refreshBtn = document.getElementById('refreshBtn');
  if (refreshBtn) {
    refreshBtn.addEventListener('click', handleSync);
  }

  const markAllReadBtn = document.getElementById('markAllReadBtn');
  if (markAllReadBtn) {
    markAllReadBtn.addEventListener('click', handleMarkAllRead);
  }

  // Settings buttons
  const saveSettingsBtn = document.getElementById('saveSettingsBtn');
  if (saveSettingsBtn) {
    saveSettingsBtn.addEventListener('click', handleSaveSettings);
  }

  const resetSettingsBtn = document.getElementById('resetSettingsBtn');
  if (resetSettingsBtn) {
    resetSettingsBtn.addEventListener('click', handleResetSettings);
  }

  const testConnectionBtn = document.getElementById('testConnectionBtn');
  if (testConnectionBtn) {
    testConnectionBtn.addEventListener('click', handleTestConnection);
  }

  const exportLogsBtn = document.getElementById('exportLogsBtn');
  if (exportLogsBtn) {
    exportLogsBtn.addEventListener('click', handleExportLogs);
  }

  const clearCacheBtn = document.getElementById('clearCacheBtn');
  if (clearCacheBtn) {
    clearCacheBtn.addEventListener('click', handleClearCache);
  }

  // Instructions buttons
  const downloadPackageBtn = document.getElementById('downloadPackageBtn');
  if (downloadPackageBtn) {
    downloadPackageBtn.addEventListener('click', handleDownloadPackage);
  }

  // Feedback - Star Rating
  setupStarRating();

  const sendFeedbackBtn = document.getElementById('sendFeedbackBtn');
  if (sendFeedbackBtn) {
    sendFeedbackBtn.addEventListener('click', handleSendFeedback);
  }
}

// ===== TAB SWITCHING =====
function switchTab(tabName) {
  currentTab = tabName;

  // Update tab buttons
  document.querySelectorAll('.nav-tab').forEach(tab => {
    tab.classList.toggle('active', tab.dataset.tab === tabName);
  });

  // Update tab content
  document.querySelectorAll('.tab-content').forEach(content => {
    content.classList.remove('active');
  });

  const activeContent = document.getElementById(`${tabName}-content`);
  if (activeContent) {
    activeContent.classList.add('active');
  }

  // Load data if needed
  if (tabName === 'notifications') {
    loadNotifications();
  } else if (tabName === 'settings') {
    loadSettings();
  }
}

// ===== FILTER MANAGEMENT =====
function setFilter(filter) {
  currentFilter = filter;

  // Update filter buttons
  document.querySelectorAll('.filter-option').forEach(button => {
    button.classList.toggle('active', button.dataset.filter === filter);
  });

  // Re-render notifications
  renderNotifications();
}

// ===== NOTIFICATIONS LOADING =====
async function loadNotifications() {
  try {
    const response = await chrome.runtime.sendMessage({
      action: 'getNotifications',
      filters: {}
    });

    if (response && response.success) {
      notifications = response.notifications || [];
      renderNotifications();
      updateNotificationCounts();
    }
  } catch (error) {
    console.error('Failed to load notifications:', error);
  }
}

function renderNotifications() {
  const listContainer = document.getElementById('notificationsList');
  const emptyState = document.getElementById('emptyState');

  if (!listContainer) return;

  // Filter notifications
  let filtered = notifications;

  // Filter by read/unread
  if (currentFilter === 'unread') {
    filtered = filtered.filter(n => !n.DnIsRead);
  } else if (currentFilter === 'read') {
    filtered = filtered.filter(n => n.DnIsRead);
  }

  // Filter by type
  if (currentTypeFilter !== 'all') {
    filtered = filtered.filter(n => getTypeName(n.DnNotificationTypeId) === currentTypeFilter);
  }

  // Sort by date (newest first)
  filtered.sort((a, b) => new Date(b.CreatedOn) - new Date(a.CreatedOn));

  // Clear existing notifications except empty state
  const existingCards = listContainer.querySelectorAll('.notification-card');
  existingCards.forEach(card => card.remove());

  if (filtered.length === 0) {
    if (emptyState) emptyState.classList.remove('hidden');
    return;
  }

  if (emptyState) emptyState.classList.add('hidden');

  // Render notifications
  filtered.forEach(notification => {
    const card = createNotificationCard(notification);
    listContainer.appendChild(card);
  });
}

function createNotificationCard(notification) {
  const template = document.getElementById('notification-card-template');
  const card = template.content.cloneNode(true);
  const cardElement = card.querySelector('.notification-card');

  // Set data attributes
  cardElement.dataset.id = notification.Id;
  const typeName = getTypeName(notification.DnNotificationTypeId);
  cardElement.dataset.type = typeName;

  // Add read class if needed
  if (notification.DnIsRead) {
    cardElement.classList.add('read');
  }

  // Set title
  const titleEl = card.querySelector('.notification-title');
  titleEl.textContent = notification.DnTitle;

  // Set type badge
  const typeBadge = card.querySelector('.notification-type-badge');
  typeBadge.textContent = getTypeEmoji(typeName) + ' ' + typeName;

  // Set date
  const dateEl = card.querySelector('.notification-date');
  dateEl.textContent = formatDate(notification.CreatedOn);

  // Set message
  const messageEl = card.querySelector('.notification-message');
  messageEl.textContent = notification.DnMessage;

  // Show Visa voting if type is visa
  if (typeName === 'visa') {
    const visaVoting = card.querySelector('.visa-voting');
    visaVoting.classList.remove('hidden');

    const dropdown = visaVoting.querySelector('.visa-dropdown');
    dropdown.addEventListener('change', (e) => {
      e.stopPropagation();
      handleVisaVote(notification.Id, e.target.value);
    });
  }

  // Delete button
  const deleteBtn = card.querySelector('.delete-btn');
  deleteBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    handleDeleteNotification(notification.Id);
  });

  // Mark as read button
  const markReadBtn = card.querySelector('.mark-read-btn');
  markReadBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    handleMarkAsRead(notification.Id);
  });

  // Click on card
  cardElement.addEventListener('click', () => {
    handleNotificationClick(notification);
  });

  return cardElement;
}

// ===== NOTIFICATION ACTIONS =====
async function handleNotificationClick(notification) {
  // Mark as read
  if (!notification.DnIsRead) {
    await handleMarkAsRead(notification.Id);
  }

  // Open in Creatio
  if (notification.DnSourceUrl) {
    const settings = await chrome.storage.sync.get('creatioUrl');
    if (settings.creatioUrl) {
      const url = settings.creatioUrl + notification.DnSourceUrl;
      chrome.tabs.create({ url });
    }
  }
}

async function handleDeleteNotification(id) {
  try {
    await chrome.runtime.sendMessage({
      action: 'deleteNotification',
      data: { id }
    });

    // Update local state
    notifications = notifications.filter(n => n.Id !== id);
    renderNotifications();
    updateNotificationCounts();
  } catch (error) {
    console.error('Failed to delete notification:', error);
  }
}

async function handleMarkAsRead(id) {
  try {
    await chrome.runtime.sendMessage({
      action: 'markAsRead',
      data: { id }
    });

    // Update local state
    const notification = notifications.find(n => n.Id === id);
    if (notification) {
      notification.DnIsRead = true;
      notification.DnDateRead = new Date().toISOString();
    }

    renderNotifications();
    updateNotificationCounts();
  } catch (error) {
    console.error('Failed to mark as read:', error);
  }
}

async function handleMarkAllRead() {
  try {
    await chrome.runtime.sendMessage({
      action: 'markAllAsRead'
    });

    // Update local state
    notifications.forEach(n => {
      n.DnIsRead = true;
      n.DnDateRead = new Date().toISOString();
    });

    renderNotifications();
    updateNotificationCounts();
  } catch (error) {
    console.error('Failed to mark all as read:', error);
  }
}

async function handleVisaVote(id, decision) {
  if (!decision) return;

  try {
    await chrome.runtime.sendMessage({
      action: 'visaVote',
      data: { id, decision }
    });

    // Auto mark as read
    await handleMarkAsRead(id);
  } catch (error) {
    console.error('Failed to submit visa vote:', error);
  }
}

// ===== NOTIFICATION COUNTS =====
function updateNotificationCounts() {
  const total = notifications.length;
  const unread = notifications.filter(n => !n.DnIsRead).length;
  const read = notifications.filter(n => n.DnIsRead).length;

  const totalCount = document.getElementById('totalCount');
  const allCount = document.getElementById('allCount');
  const unreadCount = document.getElementById('unreadCount');
  const readCount = document.getElementById('readCount');

  if (totalCount) totalCount.textContent = total;
  if (allCount) allCount.textContent = total;
  if (unreadCount) unreadCount.textContent = unread;
  if (readCount) readCount.textContent = read;
}

// ===== SYNC =====
async function handleSync() {
  const syncButton = document.getElementById('syncButton');
  if (syncButton) {
    syncButton.classList.add('syncing');
  }

  try {
    await chrome.runtime.sendMessage({ action: 'syncNow' });
    await loadNotifications();
    await updateConnectionStatus();
  } catch (error) {
    console.error('Sync failed:', error);
  } finally {
    if (syncButton) {
      setTimeout(() => {
        syncButton.classList.remove('syncing');
      }, 500);
    }
  }
}

// ===== CONNECTION STATUS =====
async function updateConnectionStatus() {
  try {
    const response = await chrome.runtime.sendMessage({
      action: 'getConnectionState'
    });

    const statusEl = document.getElementById('connectionStatus');
    if (statusEl && response) {
      const state = response.state || 'disconnected';
      statusEl.dataset.state = state;

      const statusText = statusEl.querySelector('.status-text');
      if (statusText) {
        const stateNames = {
          disconnected: 'Disconnected',
          connecting: 'Connecting',
          connected: 'Connected',
          error: 'Error'
        };
        statusText.textContent = stateNames[state] || 'Unknown';
      }
    }
  } catch (error) {
    console.error('Failed to get connection status:', error);
  }
}

// ===== SETTINGS =====
async function loadSettings() {
  try {
    const settings = await chrome.storage.sync.get([
      'creatioUrl',
      'notificationTimeout',
      'bringToFrontInterval',
      'repeatCount',
      'deliveryMode',
      'language',
      'notificationColors',
      'notificationTypesEnabled'
    ]);

    // Connection
    if (settings.creatioUrl) {
      const urlInput = document.getElementById('creatioUrl');
      if (urlInput) urlInput.value = settings.creatioUrl;
    }

    // Timing
    if (settings.notificationTimeout !== undefined) {
      const timeoutInput = document.getElementById('notificationTimeout');
      if (timeoutInput) timeoutInput.value = settings.notificationTimeout;
    }

    if (settings.bringToFrontInterval !== undefined) {
      const intervalInput = document.getElementById('bringToFrontInterval');
      if (intervalInput) intervalInput.value = settings.bringToFrontInterval;
    }

    if (settings.repeatCount !== undefined) {
      const repeatSelect = document.getElementById('repeatCount');
      if (repeatSelect) repeatSelect.value = settings.repeatCount;
    }

    // Delivery mode
    if (settings.deliveryMode) {
      const deliverySelect = document.getElementById('deliveryMode');
      if (deliverySelect) deliverySelect.value = settings.deliveryMode;
    }

    // Language
    if (settings.language) {
      const langSelect = document.getElementById('language');
      if (langSelect) langSelect.value = settings.language;
    }

    // Notification types colors and enabled state
    if (settings.notificationColors) {
      Object.entries(settings.notificationColors).forEach(([type, color]) => {
        const colorInput = document.querySelector(`input[name="color-${type}"]`);
        if (colorInput) colorInput.value = color;
      });
    }

    if (settings.notificationTypesEnabled) {
      Object.entries(settings.notificationTypesEnabled).forEach(([type, enabled]) => {
        const checkbox = document.querySelector(`input[name="type-enabled-${type}"]`);
        if (checkbox) checkbox.checked = enabled;
      });
    }
  } catch (error) {
    console.error('Failed to load settings:', error);
  }
}

async function handleSaveSettings() {
  try {
    const settings = {
      creatioUrl: document.getElementById('creatioUrl')?.value,
      notificationTimeout: parseInt(document.getElementById('notificationTimeout')?.value) || 0,
      bringToFrontInterval: parseInt(document.getElementById('bringToFrontInterval')?.value) || 20,
      repeatCount: document.getElementById('repeatCount')?.value,
      deliveryMode: document.getElementById('deliveryMode')?.value,
      language: document.getElementById('language')?.value,
      notificationColors: {},
      notificationTypesEnabled: {}
    };

    // Collect colors
    ['visa', 'reminder', 'system', 'email', 'custom', 'esn'].forEach(type => {
      const colorInput = document.querySelector(`input[name="color-${type}"]`);
      if (colorInput) {
        settings.notificationColors[type] = colorInput.value;
      }

      const checkbox = document.querySelector(`input[name="type-enabled-${type}"]`);
      if (checkbox) {
        settings.notificationTypesEnabled[type] = checkbox.checked;
      }
    });

    await chrome.storage.sync.set(settings);

    // Show feedback
    const saveBtn = document.getElementById('saveSettingsBtn');
    if (saveBtn) {
      const originalText = saveBtn.textContent;
      saveBtn.textContent = '✓ SAVED';
      saveBtn.style.backgroundColor = 'var(--color-success)';

      setTimeout(() => {
        saveBtn.textContent = originalText;
        saveBtn.style.backgroundColor = '';
      }, 2000);
    }
  } catch (error) {
    console.error('Failed to save settings:', error);
  }
}

async function handleResetSettings() {
  if (!confirm('Are you sure you want to reset all settings to default?')) {
    return;
  }

  try {
    await chrome.storage.sync.clear();
    await loadSettings();
    alert('Settings reset to default');
  } catch (error) {
    console.error('Failed to reset settings:', error);
  }
}

async function handleTestConnection() {
  const testBtn = document.getElementById('testConnectionBtn');
  if (testBtn) {
    testBtn.disabled = true;
    testBtn.textContent = 'Testing...';
  }

  try {
    const response = await chrome.runtime.sendMessage({
      action: 'testConnection'
    });

    if (response && response.success) {
      alert('Connection successful!');
    } else {
      alert('Connection failed: ' + (response?.error || 'Unknown error'));
    }
  } catch (error) {
    console.error('Test connection failed:', error);
    alert('Connection test failed: ' + error.message);
  } finally {
    if (testBtn) {
      testBtn.disabled = false;
      testBtn.textContent = 'Test Connection';
    }
  }
}

async function handleExportLogs() {
  try {
    const response = await chrome.runtime.sendMessage({
      action: 'exportLogs'
    });

    if (response && response.logs) {
      const blob = new Blob([response.logs], { type: 'text/plain' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `creatio-logs-${new Date().toISOString()}.txt`;
      a.click();
      URL.revokeObjectURL(url);
    }
  } catch (error) {
    console.error('Failed to export logs:', error);
  }
}

async function handleClearCache() {
  if (!confirm('Are you sure you want to clear the cache?')) {
    return;
  }

  try {
    await chrome.runtime.sendMessage({
      action: 'clearCache'
    });
    alert('Cache cleared successfully');
  } catch (error) {
    console.error('Failed to clear cache:', error);
  }
}

// ===== INSTRUCTIONS =====
function handleDownloadPackage() {
  // TODO: Implement package download
  alert('Package download functionality coming soon!');
}

// ===== FEEDBACK =====
function setupStarRating() {
  const stars = document.querySelectorAll('.star');

  stars.forEach(star => {
    star.addEventListener('mouseenter', () => {
      const rating = parseInt(star.dataset.rating);
      highlightStars(rating);
    });

    star.addEventListener('mouseleave', () => {
      highlightStars(selectedRating);
    });

    star.addEventListener('click', () => {
      selectedRating = parseInt(star.dataset.rating);
      stars.forEach(s => s.classList.remove('selected'));
      highlightStars(selectedRating);
      stars.forEach((s, index) => {
        if (index < selectedRating) {
          s.classList.add('selected');
        }
      });
    });
  });
}

function highlightStars(rating) {
  const stars = document.querySelectorAll('.star');
  stars.forEach((star, index) => {
    if (index < rating) {
      star.classList.add('hovered');
    } else {
      star.classList.remove('hovered');
    }
  });
}

async function handleSendFeedback() {
  const message = document.getElementById('feedbackMessage')?.value;

  if (!message || message.trim() === '') {
    alert('Please enter your feedback message');
    return;
  }

  if (selectedRating === 0) {
    alert('Please select a rating');
    return;
  }

  try {
    await chrome.runtime.sendMessage({
      action: 'sendFeedback',
      data: {
        rating: selectedRating,
        message: message
      }
    });

    alert('Thank you for your feedback!');

    // Reset form
    document.getElementById('feedbackMessage').value = '';
    selectedRating = 0;
    document.querySelectorAll('.star').forEach(s => {
      s.classList.remove('selected', 'hovered');
    });
  } catch (error) {
    console.error('Failed to send feedback:', error);
    alert('Failed to send feedback. Please try again.');
  }
}

// ===== UTILITY FUNCTIONS =====
function getTypeName(typeId) {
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

function getTypeEmoji(typeName) {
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

function formatDate(dateString) {
  const date = new Date(dateString);
  const now = new Date();
  const diff = now - date;

  // Less than 1 minute
  if (diff < 60000) {
    return 'just now';
  }

  // Less than 1 hour
  if (diff < 3600000) {
    const minutes = Math.floor(diff / 60000);
    return `${minutes} min ago`;
  }

  // Less than 24 hours
  if (diff < 86400000) {
    const hours = Math.floor(diff / 3600000);
    return `${hours}h ago`;
  }

  // Full date
  return date.toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  });
}

// ===== AUTO REFRESH =====
function startAutoRefresh() {
  setInterval(async () => {
    if (currentTab === 'notifications') {
      await loadNotifications();
      await updateConnectionStatus();
    }
  }, 10000); // Every 10 seconds
}
