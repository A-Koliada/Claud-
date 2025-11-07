/**
 * Feedback Page Logic
 */

// Notification types configuration
const NOTIFICATION_TYPES = {
  visa: {
    id: 'ead36165-7815-45d1-9805-1faa47de504a',
    name: 'Visa',
    title: 'Візування документу',
    message: 'Вам надійшов новий документ для візування. Будь ласка, розгляньте та прийміть рішення щодо затвердження документу "Договір постачання №123/2025".',
    emoji: '✍️'
  },
  reminder: {
    id: '337065ba-e6e6-4086-b493-0f6de115bc7a',
    name: 'Reminder',
    title: 'Нагадування про зустріч',
    message: 'Через 30 хвилин у вас заплановано зустріч з клієнтом "ТОВ Приклад". Місце проведення: офіс, переговорна кімната №3.',
    emoji: '🔔'
  },
  system: {
    id: '7e1bf266-2e6b-49a5-982b-4ae407f3ae26',
    name: 'System',
    title: 'Системне повідомлення',
    message: 'Оновлення системи буде виконано сьогодні о 23:00. Збережіть всі незавершені роботи. Очікуваний час простою - 15 хвилин.',
    emoji: '⚙️'
  },
  email: {
    id: '8ebcc160-7a78-444b-8904-0a78348a5141',
    name: 'Email',
    title: 'Нове повідомлення',
    message: 'Ви отримали нове повідомлення електронної пошти від john.doe@example.com: "Запит на комерційну пропозицію". Відповідь очікується до кінця тижня.',
    emoji: '📧'
  },
  custom: {
    id: 'ae6c7636-32fd-4548-91a7-1784a28e7f9e',
    name: 'Custom',
    title: 'Спеціальне повідомлення',
    message: 'Вітаємо! Ваш квартальний звіт було успішно сформовано та готовий до перегляду. Перейдіть до розділу звітів для детальної інформації.',
    emoji: '⭐'
  },
  esn: {
    id: 'fa41b6a0-eafd-4bb9-a913-aa74000b46f6',
    name: 'ESN',
    title: 'Коментар до публікації',
    message: 'Марія Іванова прокоментувала вашу публікацію: "Чудова презентація! Дуже цікаві дані щодо ринкових трендів. Чи можемо ми обговорити це детальніше на наступній зустрічі?"',
    emoji: '💬'
  }
};

// Initialize page
document.addEventListener('DOMContentLoaded', () => {
  setupEventListeners();
  loadSystemInfo();
});

/**
 * Setup event listeners
 */
function setupEventListeners() {
  // Feedback form submission
  const feedbackForm = document.getElementById('feedbackForm');
  if (feedbackForm) {
    feedbackForm.addEventListener('submit', handleFeedbackSubmit);
  }

  // Test notification buttons
  document.querySelectorAll('.button-test').forEach(button => {
    button.addEventListener('click', handleTestNotification);
  });

  // Export logs button
  const exportLogsBtn = document.getElementById('exportLogs');
  if (exportLogsBtn) {
    exportLogsBtn.addEventListener('click', handleExportLogs);
  }

  // Clear data button
  const clearDataBtn = document.getElementById('clearData');
  if (clearDataBtn) {
    clearDataBtn.addEventListener('click', handleClearData);
  }
}

/**
 * Handle feedback form submission
 */
async function handleFeedbackSubmit(event) {
  event.preventDefault();

  const type = document.getElementById('feedbackType').value;
  const subject = document.getElementById('feedbackSubject').value;
  const message = document.getElementById('feedbackMessage').value;
  const email = document.getElementById('feedbackEmail').value;

  try {
    // In real implementation, this would send to a server
    console.log('Feedback submitted:', { type, subject, message, email });

    // Show success message
    showMessage('Thank you for your feedback! We\'ll review it soon.', 'success');

    // Reset form
    event.target.reset();

  } catch (error) {
    console.error('Failed to submit feedback:', error);
    showMessage('Failed to submit feedback. Please try again.', 'error');
  }
}

/**
 * Handle test notification creation
 */
async function handleTestNotification(event) {
  const button = event.currentTarget;
  const type = button.dataset.type;
  const config = NOTIFICATION_TYPES[type];

  if (!config) {
    console.error('Unknown notification type:', type);
    return;
  }

  // Disable button and show loading state
  button.disabled = true;
  const originalText = button.textContent;
  button.textContent = '⏳ Creating...';

  try {
    // Create test notification via background script
    const response = await chrome.runtime.sendMessage({
      action: 'createTestNotification',
      data: {
        title: config.title,
        message: config.message,
        typeId: config.id,
        typeName: config.name,
        sourceUrl: `/0/CardModule/${config.name}Test`,
        priority: 1
      }
    });

    if (response.success) {
      // Show success
      button.textContent = '✅ Created!';
      showMessage(
        `Test ${config.name} notification created successfully! Check your notification popup and extension badge.`,
        'success'
      );

      // Update system info
      await loadSystemInfo();

      // Reset button after delay
      setTimeout(() => {
        button.textContent = originalText;
        button.disabled = false;
      }, 2000);

    } else {
      throw new Error(response.error || 'Failed to create notification');
    }

  } catch (error) {
    console.error('Failed to create test notification:', error);
    button.textContent = '❌ Error!';
    showMessage('Failed to create test notification. Please try again.', 'error');

    setTimeout(() => {
      button.textContent = originalText;
      button.disabled = false;
    }, 2000);
  }
}

/**
 * Load system information
 */
async function loadSystemInfo() {
  try {
    // Browser info
    const browserInfo = getBrowserInfo();
    document.getElementById('browserInfo').textContent =
      `${browserInfo.browser} ${browserInfo.version}`;

    // Connection status
    const connectionResponse = await chrome.runtime.sendMessage({
      action: 'getConnectionState'
    });

    const statusMap = {
      'connected': '🟢 Connected',
      'disconnected': '⚪ Disconnected',
      'connecting': '🟡 Connecting...',
      'error': '🔴 Error'
    };

    document.getElementById('connectionStatus').textContent =
      statusMap[connectionResponse.state] || '⚪ Unknown';

    // Total notifications
    const notificationsResponse = await chrome.runtime.sendMessage({
      action: 'getNotifications',
      filters: {}
    });

    const totalCount = notificationsResponse.success ?
      notificationsResponse.notifications.length : 0;

    document.getElementById('totalNotifications').textContent = totalCount;

  } catch (error) {
    console.error('Failed to load system info:', error);
  }
}

/**
 * Get browser information
 */
function getBrowserInfo() {
  const ua = navigator.userAgent;
  let browser = 'Unknown';
  let version = 'Unknown';

  if (ua.includes('Chrome') && !ua.includes('Edg')) {
    browser = 'Chrome';
    version = ua.match(/Chrome\/(\d+)/)?.[1] || 'Unknown';
  } else if (ua.includes('Edg')) {
    browser = 'Edge';
    version = ua.match(/Edg\/(\d+)/)?.[1] || 'Unknown';
  } else if (ua.includes('Firefox')) {
    browser = 'Firefox';
    version = ua.match(/Firefox\/(\d+)/)?.[1] || 'Unknown';
  }

  return { browser, version };
}

/**
 * Handle export logs
 */
async function handleExportLogs() {
  const button = document.getElementById('exportLogs');
  button.disabled = true;

  try {
    // Get logs from storage
    const result = await chrome.storage.local.get('recentLogs');
    const logs = result.recentLogs || [];

    // Create log file content
    const logContent = logs
      .map(log => {
        return `[${log.timestamp}] [${log.level.toUpperCase()}] ${log.message}\n${log.data || ''}\n`;
      })
      .join('\n');

    // Download file
    const blob = new Blob([logContent], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `creatio-notifications-logs-${Date.now()}.txt`;
    a.click();
    URL.revokeObjectURL(url);

    showMessage('Logs exported successfully!', 'success');

  } catch (error) {
    console.error('Failed to export logs:', error);
    showMessage('Failed to export logs. Please try again.', 'error');
  } finally {
    button.disabled = false;
  }
}

/**
 * Handle clear all data
 */
async function handleClearData() {
  const confirmed = confirm(
    'Are you sure you want to clear all data?\n\n' +
    'This will delete:\n' +
    '- All notifications\n' +
    '- All settings\n' +
    '- All cached data\n\n' +
    'This action cannot be undone!'
  );

  if (!confirmed) return;

  const button = document.getElementById('clearData');
  button.disabled = true;

  try {
    // Clear all storage
    await chrome.storage.local.clear();
    await chrome.storage.sync.clear();

    // Clear IndexedDB
    await new Promise((resolve, reject) => {
      const request = indexedDB.deleteDatabase('CreatioNotificationsDB');
      request.onsuccess = () => resolve();
      request.onerror = () => reject(request.error);
    });

    showMessage('All data cleared successfully! Extension will reload...', 'success');

    // Reload extension
    setTimeout(() => {
      chrome.runtime.reload();
    }, 2000);

  } catch (error) {
    console.error('Failed to clear data:', error);
    showMessage('Failed to clear data. Please try again.', 'error');
    button.disabled = false;
  }
}

/**
 * Show message to user
 */
function showMessage(text, type = 'success') {
  // Remove existing message
  const existingMessage = document.querySelector('.message');
  if (existingMessage) {
    existingMessage.remove();
  }

  // Create new message
  const message = document.createElement('div');
  message.className = `message ${type} show`;
  message.textContent = text;

  // Insert at top of content
  const content = document.querySelector('.content');
  content.insertBefore(message, content.firstChild);

  // Auto-hide after 5 seconds
  setTimeout(() => {
    message.classList.remove('show');
    setTimeout(() => message.remove(), 300);
  }, 5000);
}

// Load system info on page load
loadSystemInfo();
