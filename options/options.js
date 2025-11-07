/**
 * Options Page Logic
 */

// Initialize page
document.addEventListener('DOMContentLoaded', async () => {
  await loadSettings();
  setupEventListeners();
});

/**
 * Setup event listeners
 */
function setupEventListeners() {
  // Save settings button
  document.getElementById('saveSettings').addEventListener('click', saveSettings);

  // Reset settings button
  document.getElementById('resetSettings').addEventListener('click', resetSettings);

  // Test connection button
  document.getElementById('testConnection').addEventListener('click', testConnection);
}

/**
 * Load settings from storage
 */
async function loadSettings() {
  try {
    const settings = await chrome.storage.sync.get(null);

    // Connection settings
    if (settings.creatioUrl) {
      document.getElementById('creatioUrl').value = settings.creatioUrl;
    }
    if (settings.contactId) {
      document.getElementById('contactId').value = settings.contactId;
    }

    // Notification settings
    if (settings.deliveryMode) {
      document.getElementById('deliveryMode').value = settings.deliveryMode;
    }
    if (settings.notificationTimeout !== undefined) {
      document.getElementById('notificationTimeout').value = settings.notificationTimeout;
    }
    if (settings.bringToFrontInterval !== undefined) {
      document.getElementById('bringToFrontInterval').value = settings.bringToFrontInterval;
    }
    if (settings.repeatCount !== undefined) {
      document.getElementById('repeatCount').value = settings.repeatCount;
    }

    // Notification types
    if (settings.notificationTypesEnabled) {
      document.getElementById('typeVisa').checked = settings.notificationTypesEnabled.visa ?? true;
      document.getElementById('typeReminder').checked = settings.notificationTypesEnabled.reminder ?? true;
      document.getElementById('typeSystem').checked = settings.notificationTypesEnabled.system ?? true;
      document.getElementById('typeEmail').checked = settings.notificationTypesEnabled.email ?? true;
      document.getElementById('typeCustom').checked = settings.notificationTypesEnabled.custom ?? true;
      document.getElementById('typeEsn').checked = settings.notificationTypesEnabled.esn ?? true;
    }

    // Notification colors
    if (settings.notificationColors) {
      document.getElementById('colorVisa').value = settings.notificationColors.visa || '#E91E63';
      document.getElementById('colorReminder').value = settings.notificationColors.reminder || '#FFB800';
      document.getElementById('colorSystem').value = settings.notificationColors.system || '#FF4013';
      document.getElementById('colorEmail').value = settings.notificationColors.email || '#00B4D8';
      document.getElementById('colorCustom').value = settings.notificationColors.custom || '#9D4EDD';
      document.getElementById('colorEsn').value = settings.notificationColors.esn || '#29BB74';
    }

    // Language
    if (settings.language) {
      document.getElementById('language').value = settings.language;
    }

    console.log('Settings loaded successfully');

  } catch (error) {
    console.error('Failed to load settings:', error);
    showStatus('saveStatus', 'Failed to load settings', 'error');
  }
}

/**
 * Save settings to storage
 */
async function saveSettings() {
  const button = document.getElementById('saveSettings');
  button.disabled = true;
  button.textContent = '💾 Saving...';

  try {
    // Gather all settings
    const settings = {
      creatioUrl: document.getElementById('creatioUrl').value.trim().replace(/\/$/, ''),
      contactId: document.getElementById('contactId').value.trim() || null,
      deliveryMode: document.getElementById('deliveryMode').value,
      notificationTimeout: parseInt(document.getElementById('notificationTimeout').value),
      bringToFrontInterval: parseInt(document.getElementById('bringToFrontInterval').value),
      repeatCount: parseInt(document.getElementById('repeatCount').value),
      notificationTypesEnabled: {
        visa: document.getElementById('typeVisa').checked,
        reminder: document.getElementById('typeReminder').checked,
        system: document.getElementById('typeSystem').checked,
        email: document.getElementById('typeEmail').checked,
        custom: document.getElementById('typeCustom').checked,
        esn: document.getElementById('typeEsn').checked
      },
      notificationColors: {
        visa: document.getElementById('colorVisa').value,
        reminder: document.getElementById('colorReminder').value,
        system: document.getElementById('colorSystem').value,
        email: document.getElementById('colorEmail').value,
        custom: document.getElementById('colorCustom').value,
        esn: document.getElementById('colorEsn').value
      },
      language: document.getElementById('language').value
    };

    // Validate settings
    if (settings.creatioUrl && !settings.creatioUrl.startsWith('https://')) {
      throw new Error('Creatio URL must start with https://');
    }

    if (settings.notificationTimeout < 0 || settings.notificationTimeout > 300) {
      throw new Error('Notification timeout must be between 0 and 300 seconds');
    }

    if (settings.bringToFrontInterval < 1 || settings.bringToFrontInterval > 60) {
      throw new Error('Bring to front interval must be between 1 and 60 seconds');
    }

    if (settings.repeatCount < 0 || settings.repeatCount > 20) {
      throw new Error('Repeat count must be between 0 and 20');
    }

    // Save to storage
    await chrome.storage.sync.set(settings);

    // Show success message
    showStatus('saveStatus', '✓ Settings saved successfully!', 'success');

    console.log('Settings saved:', settings);

  } catch (error) {
    console.error('Failed to save settings:', error);
    showStatus('saveStatus', `Error: ${error.message}`, 'error');
  } finally {
    button.disabled = false;
    button.textContent = '💾 Save Settings';
  }
}

/**
 * Reset settings to defaults
 */
async function resetSettings() {
  const confirmed = confirm(
    'Are you sure you want to reset all settings to defaults?\n\nThis action cannot be undone.'
  );

  if (!confirmed) return;

  const button = document.getElementById('resetSettings');
  button.disabled = true;

  try {
    // Clear all settings
    await chrome.storage.sync.clear();

    // Initialize defaults
    await chrome.runtime.sendMessage({ action: 'initializeSettings' });

    // Reload settings
    await loadSettings();

    showStatus('saveStatus', '✓ Settings reset to defaults', 'success');

  } catch (error) {
    console.error('Failed to reset settings:', error);
    showStatus('saveStatus', `Error: ${error.message}`, 'error');
  } finally {
    button.disabled = false;
  }
}

/**
 * Test connection to Creatio
 */
async function testConnection() {
  const button = document.getElementById('testConnection');
  button.disabled = true;
  button.textContent = '🔌 Testing...';

  try {
    const creatioUrl = document.getElementById('creatioUrl').value.trim();

    if (!creatioUrl) {
      throw new Error('Please enter Creatio URL first');
    }

    // Test connection via background script
    const response = await chrome.runtime.sendMessage({
      action: 'testConnection'
    });

    if (response.success) {
      showStatus('connectionStatus', '✓ Connection successful!', 'success');
    } else {
      throw new Error(response.error || 'Connection failed');
    }

  } catch (error) {
    console.error('Connection test failed:', error);
    showStatus('connectionStatus', `✗ ${error.message}`, 'error');
  } finally {
    button.disabled = false;
    button.textContent = '🔌 Test Connection';
  }
}

/**
 * Show status message
 */
function showStatus(elementId, message, type = 'success') {
  const statusElement = document.getElementById(elementId);

  if (!statusElement) return;

  statusElement.textContent = message;
  statusElement.className = `status-message ${type}`;
  statusElement.style.display = 'block';

  // Auto-hide after 5 seconds
  setTimeout(() => {
    statusElement.style.display = 'none';
  }, 5000);
}
