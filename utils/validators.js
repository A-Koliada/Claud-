/**
 * Validation utilities for Creatio Notifications Extension
 * Validates URLs, settings, and user input
 */

export class Validators {
  /**
   * Validate URL format
   * @param {string} url - URL to validate
   * @returns {boolean} True if valid
   */
  static validateUrl(url) {
    try {
      const urlObj = new URL(url);
      return urlObj.protocol === 'https:';
    } catch {
      return false;
    }
  }

  /**
   * Validate Creatio URL
   * @param {string} url - URL to validate
   * @returns {Object} Validation result
   */
  static validateCreatioUrl(url) {
    if (!url || typeof url !== 'string') {
      return { valid: false, error: 'URL is required' };
    }

    // Remove trailing slash for consistency
    url = url.trim().replace(/\/$/, '');

    if (!this.validateUrl(url)) {
      return { valid: false, error: 'Invalid URL format. Must be HTTPS.' };
    }

    // Check if it's a Creatio URL
    if (!url.includes('creatio.com') && !url.includes('.creatio.')) {
      return {
        valid: false,
        error: 'URL must be a valid Creatio instance (e.g., https://your-instance.creatio.com)'
      };
    }

    return { valid: true, value: url };
  }

  /**
   * Validate GUID format
   * @param {string} guid - GUID to validate
   * @returns {Object} Validation result
   */
  static validateGuid(guid) {
    if (!guid) {
      return { valid: false, error: 'GUID is required' };
    }

    const guidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
    if (!guidRegex.test(guid)) {
      return { valid: false, error: 'Invalid GUID format' };
    }

    return { valid: true, value: guid };
  }

  /**
   * Validate timeout value
   * @param {number|string} value - Timeout value in seconds
   * @returns {Object} Validation result
   */
  static validateTimeout(value) {
    const num = parseInt(value);
    if (isNaN(num) || num < 0) {
      return { valid: false, error: 'Timeout must be a positive number or 0 (for manual close)' };
    }
    if (num > 300) {
      return { valid: false, error: 'Timeout cannot exceed 300 seconds (5 minutes)' };
    }
    return { valid: true, value: num };
  }

  /**
   * Validate bring to front interval
   * @param {number|string} value - Interval in seconds
   * @returns {Object} Validation result
   */
  static validateInterval(value) {
    const num = parseInt(value);
    if (isNaN(num) || num < 1) {
      return { valid: false, error: 'Interval must be at least 1 second' };
    }
    if (num > 60) {
      return { valid: false, error: 'Interval cannot exceed 60 seconds' };
    }
    return { valid: true, value: num };
  }

  /**
   * Validate repeat count
   * @param {number|string} value - Repeat count
   * @returns {Object} Validation result
   */
  static validateRepeatCount(value) {
    if (value === 'Infinity' || value === Infinity) {
      return { valid: true, value: Infinity };
    }

    const num = parseInt(value);
    if (isNaN(num) || num < 0 || num > 20) {
      return { valid: false, error: 'Repeat count must be between 0 and 20, or Infinity' };
    }
    return { valid: true, value: num };
  }

  /**
   * Validate HEX color
   * @param {string} color - Color in HEX format
   * @returns {Object} Validation result
   */
  static validateColor(color) {
    if (!color) {
      return { valid: false, error: 'Color is required' };
    }

    // Check HEX format
    const hexRegex = /^#([A-Fa-f0-9]{6}|[A-Fa-f0-9]{3})$/;
    if (!hexRegex.test(color)) {
      return { valid: false, error: 'Invalid color format. Must be HEX (e.g., #FF5733)' };
    }
    return { valid: true, value: color.toUpperCase() };
  }

  /**
   * Validate language code
   * @param {string} lang - Language code
   * @returns {Object} Validation result
   */
  static validateLanguage(lang) {
    const supportedLanguages = ['uk', 'en', 'pl'];
    if (!supportedLanguages.includes(lang)) {
      return {
        valid: false,
        error: `Language must be one of: ${supportedLanguages.join(', ')}`
      };
    }
    return { valid: true, value: lang };
  }

  /**
   * Validate delivery mode
   * @param {string} mode - Delivery mode
   * @returns {Object} Validation result
   */
  static validateDeliveryMode(mode) {
    const validModes = ['miniWindow', 'systemNotification'];
    if (!validModes.includes(mode)) {
      return {
        valid: false,
        error: `Delivery mode must be one of: ${validModes.join(', ')}`
      };
    }
    return { valid: true, value: mode };
  }

  /**
   * Validate email format
   * @param {string} email - Email address
   * @returns {Object} Validation result
   */
  static validateEmail(email) {
    if (!email) {
      return { valid: false, error: 'Email is required' };
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) {
      return { valid: false, error: 'Invalid email format' };
    }
    return { valid: true, value: email };
  }

  /**
   * Validate non-empty string
   * @param {string} value - String to validate
   * @param {string} fieldName - Field name for error message
   * @param {number} minLength - Minimum length
   * @param {number} maxLength - Maximum length
   * @returns {Object} Validation result
   */
  static validateString(value, fieldName = 'Field', minLength = 1, maxLength = 1000) {
    if (!value || typeof value !== 'string') {
      return { valid: false, error: `${fieldName} is required` };
    }

    const trimmed = value.trim();
    if (trimmed.length < minLength) {
      return { valid: false, error: `${fieldName} must be at least ${minLength} characters` };
    }
    if (trimmed.length > maxLength) {
      return { valid: false, error: `${fieldName} cannot exceed ${maxLength} characters` };
    }

    return { valid: true, value: trimmed };
  }

  /**
   * Validate positive integer
   * @param {number|string} value - Value to validate
   * @param {string} fieldName - Field name for error message
   * @returns {Object} Validation result
   */
  static validatePositiveInteger(value, fieldName = 'Value') {
    const num = parseInt(value);
    if (isNaN(num) || num < 0 || !Number.isInteger(num)) {
      return { valid: false, error: `${fieldName} must be a positive integer` };
    }
    return { valid: true, value: num };
  }

  /**
   * Validate notification type settings
   * @param {Object} settings - Notification type settings
   * @returns {Object} Validation result
   */
  static validateNotificationTypeSettings(settings) {
    if (!settings || typeof settings !== 'object') {
      return { valid: false, error: 'Invalid notification type settings' };
    }

    const requiredTypes = ['visa', 'reminder', 'system', 'email', 'custom', 'esn'];
    for (const type of requiredTypes) {
      if (!(type in settings)) {
        return { valid: false, error: `Missing notification type: ${type}` };
      }
      if (typeof settings[type] !== 'boolean') {
        return { valid: false, error: `Invalid value for ${type}: must be boolean` };
      }
    }

    return { valid: true, value: settings };
  }

  /**
   * Validate notification colors
   * @param {Object} colors - Notification colors
   * @returns {Object} Validation result
   */
  static validateNotificationColors(colors) {
    if (!colors || typeof colors !== 'object') {
      return { valid: false, error: 'Invalid notification colors' };
    }

    const requiredTypes = ['visa', 'reminder', 'system', 'email', 'custom', 'esn'];
    const validatedColors = {};

    for (const type of requiredTypes) {
      if (!(type in colors)) {
        return { valid: false, error: `Missing color for type: ${type}` };
      }

      const colorValidation = this.validateColor(colors[type]);
      if (!colorValidation.valid) {
        return { valid: false, error: `Invalid color for ${type}: ${colorValidation.error}` };
      }

      validatedColors[type] = colorValidation.value;
    }

    return { valid: true, value: validatedColors };
  }
}
