/**
 * Notification Popup Logic
 */

let notification = null;
let notificationId = null;

// Type configurations
const TYPE_CONFIG = {
  'Visa': { emoji: '✍️', color: '#E91E63' },
  'Reminder': { emoji: '🔔', color: '#FFB800' },
  'System': { emoji: '⚙️', color: '#FF4013' },
  'Email': { emoji: '📧', color: '#00B4D8' },
  'Custom': { emoji: '⭐', color: '#9D4EDD' },
  'ESN': { emoji: '💬', color: '#29BB74' }
};

// Initialize popup
document.addEventListener('DOMContentLoaded', async () => {
  await loadNotification();
  setupEventListeners();
  startAutoClose();
  startBringToFront();
});

/**
 * Load notification data
 */
async function loadNotification() {
  try {
    // Get notification ID from URL
    const params = new URLSearchParams(window.location.search);
    notificationId = params.get('id');

    if (!notificationId) {
      throw new Error('No notification ID provided');
    }

    // Get notification from background
    const response = await chrome.runtime.sendMessage({
      action: 'getNotifications',
      filters: {}
    });

    if (response.success) {
      notification = response.notifications.find(n => n.Id === notificationId);

      if (!notification) {
        throw new Error('Notification not found');
      }

      renderNotification();
    }

  } catch (error) {
    console.error('Failed to load notification:', error);
    document.body.innerHTML = `
      <div class="loading">
        <p>Error loading notification</p>
      </div>
    `;
  }
}

/**
 * Render notification content
 */
function renderNotification() {
  if (!notification) return;

  // Type configuration
  const typeConfig = TYPE_CONFIG[notification.DnNotificationTypeName] || {
    emoji: '📬',
    color: '#757575'
  };

  // Update header
  document.getElementById('typeEmoji').textContent = typeConfig.emoji;
  document.getElementById('typeName').textContent = notification.DnNotificationTypeName || 'Notification';

  const header = document.querySelector('.notification-header');
  header.style.background = `linear-gradient(135deg, ${typeConfig.color} 0%, ${adjustColor(typeConfig.color, -20)} 100%)`;

  // Update content
  document.getElementById('notificationTitle').textContent = notification.DnTitle || 'Notification';
  document.getElementById('notificationMessage').textContent = notification.DnMessage || '';
  document.getElementById('notificationTime').textContent = formatDate(notification.CreatedOn);

  // Show visa actions if visa type
  if (notification.DnNotificationTypeName === 'Visa') {
    document.getElementById('visaActions').style.display = 'block';
  }

  // Update window title
  document.title = `${notification.DnNotificationTypeName} - ${notification.DnTitle}`;
}

/**
 * Setup event listeners
 */
function setupEventListeners() {
  // Close button
  document.getElementById('closeButton').addEventListener('click', closeWindow);

  // Open in Creatio
  document.getElementById('openButton').addEventListener('click', openInCreatio);

  // Mark as read
  document.getElementById('markReadButton').addEventListener('click', markAsRead);

  // Visa actions
  document.getElementById('visaApprove')?.addEventListener('click', () => handleVisaDecision('approve'));
  document.getElementById('visaReject')?.addEventListener('click', () => handleVisaDecision('reject'));
  document.getElementById('visaCancel')?.addEventListener('click', () => handleVisaDecision('cancel'));

  // Keyboard shortcuts
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      closeWindow();
    } else if (e.key === 'Enter') {
      openInCreatio();
    }
  });
}

/**
 * Open notification in Creatio
 */
async function openInCreatio() {
  if (!notification || !notification.DnSourceUrl) {
    console.warn('No source URL available');
    return;
  }

  try {
    const settings = await chrome.storage.sync.get('creatioUrl');

    if (settings.creatioUrl) {
      const url = settings.creatioUrl + notification.DnSourceUrl;
      await chrome.tabs.create({ url });

      // Mark as read
      await markAsRead();

      // Close window
      closeWindow();
    }
  } catch (error) {
    console.error('Failed to open in Creatio:', error);
  }
}

/**
 * Mark notification as read
 */
async function markAsRead() {
  if (!notificationId) return;

  try {
    await chrome.runtime.sendMessage({
      action: 'markAsRead',
      id: notificationId
    });

    // Update button
    const button = document.getElementById('markReadButton');
    button.textContent = '✓ Marked';
    button.disabled = true;

  } catch (error) {
    console.error('Failed to mark as read:', error);
  }
}

/**
 * Handle visa decision
 */
async function handleVisaDecision(decision) {
  if (!notificationId) return;

  try {
    const updates = {
      DnVisaPositive: decision === 'approve',
      DnVisaNegative: decision === 'reject',
      DnVisaCanceled: decision === 'cancel'
    };

    await chrome.runtime.sendMessage({
      action: 'updateNotification',
      data: {
        id: notificationId,
        changes: updates
      }
    });

    // Visual feedback
    const buttons = document.querySelectorAll('.visa-button');
    buttons.forEach(btn => btn.disabled = true);

    // Show success message
    const visaActions = document.getElementById('visaActions');
    visaActions.innerHTML = `
      <div style="text-align: center; padding: 16px; color: #4CAF50; font-weight: 600;">
        ✓ Visa ${decision} recorded successfully
      </div>
    `;

    // Mark as read and close after delay
    await markAsRead();

    setTimeout(() => {
      closeWindow();
    }, 1500);

  } catch (error) {
    console.error('Failed to handle visa decision:', error);
  }
}

/**
 * Start auto-close timer
 */
async function startAutoClose() {
  try {
    const settings = await chrome.storage.sync.get('notificationTimeout');
    const timeout = settings.notificationTimeout || 0;

    if (timeout > 0) {
      setTimeout(() => {
        closeWindow();
      }, timeout * 1000);
    }
  } catch (error) {
    console.error('Failed to start auto-close:', error);
  }
}

/**
 * Start bring-to-front timer
 */
async function startBringToFront() {
  try {
    const settings = await chrome.storage.sync.get(['bringToFrontInterval', 'repeatCount']);
    const interval = (settings.bringToFrontInterval || 20) * 1000;
    const maxRepeats = settings.repeatCount || 3;
    let repeatCount = 0;

    const bringToFront = async () => {
      try {
        const currentWindow = await chrome.windows.getCurrent();
        await chrome.windows.update(currentWindow.id, { focused: true });

        repeatCount++;

        if (repeatCount < maxRepeats || maxRepeats === Infinity) {
          setTimeout(bringToFront, interval);
        }
      } catch (error) {
        console.error('Failed to bring window to front:', error);
      }
    };

    // Start after first interval
    setTimeout(bringToFront, interval);

  } catch (error) {
    console.error('Failed to start bring-to-front:', error);
  }
}

/**
 * Close window
 */
async function closeWindow() {
  try {
    const currentWindow = await chrome.windows.getCurrent();
    await chrome.windows.remove(currentWindow.id);
  } catch (error) {
    console.error('Failed to close window:', error);
    window.close();
  }
}

/**
 * Format date to relative time
 */
function formatDate(dateString) {
  const date = new Date(dateString);
  const now = new Date();
  const diff = now - date;

  if (diff < 60000) return 'Just now';
  if (diff < 3600000) return `${Math.floor(diff / 60000)} minutes ago`;
  if (diff < 86400000) return `${Math.floor(diff / 3600000)} hours ago`;

  return date.toLocaleString('en-GB', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  });
}

/**
 * Adjust color brightness
 */
function adjustColor(color, amount) {
  const num = parseInt(color.replace('#', ''), 16);
  const r = Math.max(0, Math.min(255, (num >> 16) + amount));
  const g = Math.max(0, Math.min(255, ((num >> 8) & 0x00FF) + amount));
  const b = Math.max(0, Math.min(255, (num & 0x0000FF) + amount));
  return `#${((r << 16) | (g << 8) | b).toString(16).padStart(6, '0')}`;
}
