/**
 * Settings Store for Creatio Notifications Extension
 * Wrapper for chrome.storage.sync API
 */

import { logger } from '../utils/logger.js';
import { errorHandler } from '../utils/error-handler.js';
import { Validators } from '../utils/validators.js';

// Default settings
const DEFAULT_SETTINGS = {
  creatioUrl: '',
  contactId: null,
  notificationTimeout: 0,
  bringToFrontInterval: 20,
  repeatCount: 3,
  deliveryMode: 'miniWindow',
  language: 'en',
  notificationColors: {
    visa: '#E91E63',
    reminder: '#FFB800',
    system: '#FF4013',
    email: '#00B4D8',
    custom: '#9D4EDD',
    esn: '#29BB74'
  },
  notificationTypesEnabled: {
    visa: true,
    reminder: true,
    system: true,
    email: true,
    custom: true,
    esn: true
  }
};

class SettingsStore {
  constructor() {
    this.listeners = new Set();
  }

  /**
   * Initialize settings with defaults
   * @returns {Promise<Object>} Settings object
   */
  async initialize() {
    try {
      const stored = await this.getAll();

      // Merge with defaults for any missing keys
      const settings = { ...DEFAULT_SETTINGS, ...stored };

      // Save merged settings
      await chrome.storage.sync.set(settings);

      logger.info('Settings initialized');
      return settings;
    } catch (error) {
      errorHandler.handle(error, { context: 'Settings initialization' });
      throw error;
    }
  }

  /**
   * Get all settings
   * @returns {Promise<Object>} Settings object
   */
  async getAll() {
    try {
      const settings = await chrome.storage.sync.get(null);
      return settings;
    } catch (error) {
      errorHandler.handle(error, { context: 'Get all settings' });
      throw error;
    }
  }

  /**
   * Get specific setting
   * @param {string} key - Setting key
   * @param {*} defaultValue - Default value if not found
   * @returns {Promise<*>} Setting value
   */
  async get(key, defaultValue = null) {
    try {
      const result = await chrome.storage.sync.get(key);
      return result[key] !== undefined ? result[key] : defaultValue;
    } catch (error) {
      errorHandler.handle(error, { context: `Get setting: ${key}` });
      return defaultValue;
    }
  }

  /**
   * Get multiple settings
   * @param {Array<string>} keys - Array of setting keys
   * @returns {Promise<Object>} Object with requested settings
   */
  async getMultiple(keys) {
    try {
      return await chrome.storage.sync.get(keys);
    } catch (error) {
      errorHandler.handle(error, { context: 'Get multiple settings' });
      throw error;
    }
  }

  /**
   * Set setting with validation
   * @param {string} key - Setting key
   * @param {*} value - Setting value
   * @returns {Promise<void>}
   */
  async set(key, value) {
    try {
      // Validate before setting
      const validation = this.validateSetting(key, value);
      if (!validation.valid) {
        throw new Error(validation.error);
      }

      await chrome.storage.sync.set({ [key]: validation.value || value });
      logger.debug(`Setting updated: ${key}`);

      // Notify listeners
      this.notifyListeners({ [key]: validation.value || value });
    } catch (error) {
      errorHandler.handle(error, { context: `Set setting: ${key}` });
      throw error;
    }
  }

  /**
   * Set multiple settings
   * @param {Object} settings - Settings object
   * @returns {Promise<void>}
   */
  async setMultiple(settings) {
    try {
      // Validate all settings
      const validatedSettings = {};

      for (const [key, value] of Object.entries(settings)) {
        const validation = this.validateSetting(key, value);
        if (!validation.valid) {
          throw new Error(`${key}: ${validation.error}`);
        }
        validatedSettings[key] = validation.value || value;
      }

      await chrome.storage.sync.set(validatedSettings);
      logger.debug('Multiple settings updated');

      // Notify listeners
      this.notifyListeners(validatedSettings);
    } catch (error) {
      errorHandler.handle(error, { context: 'Set multiple settings' });
      throw error;
    }
  }

  /**
   * Validate setting value
   * @param {string} key - Setting key
   * @param {*} value - Setting value
   * @returns {Object} Validation result
   */
  validateSetting(key, value) {
    switch (key) {
      case 'creatioUrl':
        return Validators.validateCreatioUrl(value);

      case 'contactId':
        if (!value) return { valid: true, value: null };
        return Validators.validateGuid(value);

      case 'notificationTimeout':
        return Validators.validateTimeout(value);

      case 'bringToFrontInterval':
        return Validators.validateInterval(value);

      case 'repeatCount':
        return Validators.validateRepeatCount(value);

      case 'deliveryMode':
        return Validators.validateDeliveryMode(value);

      case 'language':
        return Validators.validateLanguage(value);

      case 'notificationColors':
        return Validators.validateNotificationColors(value);

      case 'notificationTypesEnabled':
        return Validators.validateNotificationTypeSettings(value);

      default:
        // Unknown setting, allow without validation
        return { valid: true };
    }
  }

  /**
   * Reset to default settings
   * @returns {Promise<void>}
   */
  async resetToDefaults() {
    try {
      await chrome.storage.sync.clear();
      await chrome.storage.sync.set(DEFAULT_SETTINGS);
      logger.info('Settings reset to defaults');

      // Notify listeners
      this.notifyListeners(DEFAULT_SETTINGS);
    } catch (error) {
      errorHandler.handle(error, { context: 'Reset settings' });
      throw error;
    }
  }

  /**
   * Export settings as JSON
   * @returns {Promise<string>} Settings JSON string
   */
  async export() {
    try {
      const settings = await this.getAll();
      return JSON.stringify(settings, null, 2);
    } catch (error) {
      errorHandler.handle(error, { context: 'Export settings' });
      throw error;
    }
  }

  /**
   * Import settings from JSON
   * @param {string} json - Settings JSON string
   * @returns {Promise<void>}
   */
  async import(json) {
    try {
      const settings = JSON.parse(json);

      // Validate imported settings
      for (const [key, value] of Object.entries(settings)) {
        const validation = this.validateSetting(key, value);
        if (!validation.valid) {
          throw new Error(`Invalid setting ${key}: ${validation.error}`);
        }
      }

      await chrome.storage.sync.set(settings);
      logger.info('Settings imported successfully');

      // Notify listeners
      this.notifyListeners(settings);
    } catch (error) {
      errorHandler.handle(error, { context: 'Import settings' });
      throw error;
    }
  }

  /**
   * Add change listener
   * @param {Function} callback - Callback function
   */
  addListener(callback) {
    this.listeners.add(callback);
  }

  /**
   * Remove change listener
   * @param {Function} callback - Callback function
   */
  removeListener(callback) {
    this.listeners.delete(callback);
  }

  /**
   * Notify all listeners of changes
   * @param {Object} changes - Changed settings
   */
  notifyListeners(changes) {
    this.listeners.forEach(callback => {
      try {
        callback(changes);
      } catch (error) {
        logger.error('Error in settings listener', error);
      }
    });
  }

  /**
   * Get default settings
   * @returns {Object} Default settings
   */
  getDefaults() {
    return { ...DEFAULT_SETTINGS };
  }
}

// Create singleton instance
export const settingsStore = new SettingsStore();

// Listen for storage changes
if (typeof chrome !== 'undefined' && chrome.storage) {
  chrome.storage.onChanged.addListener((changes, areaName) => {
    if (areaName === 'sync') {
      const changedSettings = {};
      for (const [key, { newValue }] of Object.entries(changes)) {
        changedSettings[key] = newValue;
      }
      settingsStore.notifyListeners(changedSettings);
    }
  });
}
