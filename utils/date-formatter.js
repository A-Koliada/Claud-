/**
 * Date formatting utility for Creatio Notifications Extension
 * Provides localized date and time formatting
 */

export class DateFormatter {
  constructor(locale = 'en') {
    this.locale = locale;
    this.translations = {
      en: {
        just_now: 'Just now',
        minutes_ago: 'minutes ago',
        hours_ago: 'hours ago',
        yesterday: 'Yesterday',
        today: 'Today'
      },
      uk: {
        just_now: 'Щойно',
        minutes_ago: 'хвилин тому',
        hours_ago: 'годин тому',
        yesterday: 'Вчора',
        today: 'Сьогодні'
      },
      pl: {
        just_now: 'Teraz',
        minutes_ago: 'minut temu',
        hours_ago: 'godzin temu',
        yesterday: 'Wczoraj',
        today: 'Dzisiaj'
      }
    };
  }

  /**
   * Set locale for formatting
   * @param {string} locale - Locale code (en, uk, pl)
   */
  setLocale(locale) {
    if (this.translations[locale]) {
      this.locale = locale;
    }
  }

  /**
   * Format date with relative time (smart formatting)
   * @param {string|Date} dateString - Date to format
   * @returns {string} Formatted date string
   */
  formatDate(dateString) {
    const date = new Date(dateString);
    const now = new Date();
    const diff = now - date;

    // Less than 1 minute
    if (diff < 60000) {
      return this.translate('just_now');
    }

    // Less than 1 hour
    if (diff < 3600000) {
      const minutes = Math.floor(diff / 60000);
      return `${minutes} ${this.translate('minutes_ago')}`;
    }

    // Less than 24 hours
    if (diff < 86400000) {
      const hours = Math.floor(diff / 3600000);
      return `${hours} ${this.translate('hours_ago')}`;
    }

    // Today
    if (this.isToday(date)) {
      return `${this.translate('today')}, ${this.formatTime(date)}`;
    }

    // Yesterday
    if (this.isYesterday(date)) {
      return `${this.translate('yesterday')}, ${this.formatTime(date)}`;
    }

    // More than 1 day ago
    return this.formatFullDate(date);
  }

  /**
   * Format time only (HH:MM)
   * @param {Date} date - Date object
   * @returns {string} Formatted time
   */
  formatTime(date) {
    return date.toLocaleTimeString(this.locale, {
      hour: '2-digit',
      minute: '2-digit'
    });
  }

  /**
   * Format full date (DD.MM.YYYY HH:MM)
   * @param {Date} date - Date object
   * @returns {string} Formatted date
   */
  formatFullDate(date) {
    return date.toLocaleDateString(this.locale, {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  }

  /**
   * Format date for display (DD.MM.YYYY)
   * @param {Date} date - Date object
   * @returns {string} Formatted date
   */
  formatDateOnly(date) {
    return date.toLocaleDateString(this.locale, {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric'
    });
  }

  /**
   * Format date with month name (1 January 2025)
   * @param {Date} date - Date object
   * @returns {string} Formatted date
   */
  formatDateWithMonth(date) {
    return date.toLocaleDateString(this.locale, {
      day: 'numeric',
      month: 'long',
      year: 'numeric'
    });
  }

  /**
   * Format ISO date string to readable format
   * @param {string} isoString - ISO date string
   * @returns {string} Formatted date
   */
  formatISODate(isoString) {
    try {
      const date = new Date(isoString);
      if (isNaN(date.getTime())) {
        return isoString;
      }
      return this.formatDate(date);
    } catch {
      return isoString;
    }
  }

  /**
   * Check if date is today
   * @param {Date} date - Date to check
   * @returns {boolean} True if today
   */
  isToday(date) {
    const now = new Date();
    return date.toDateString() === now.toDateString();
  }

  /**
   * Check if date is yesterday
   * @param {Date} date - Date to check
   * @returns {boolean} True if yesterday
   */
  isYesterday(date) {
    const yesterday = new Date();
    yesterday.setDate(yesterday.getDate() - 1);
    return date.toDateString() === yesterday.toDateString();
  }

  /**
   * Get relative time (e.g., "2 hours ago", "5 minutes ago")
   * @param {string|Date} dateString - Date to format
   * @returns {string} Relative time string
   */
  getRelativeTime(dateString) {
    const date = new Date(dateString);
    const now = new Date();
    const diff = now - date;

    // Future date
    if (diff < 0) {
      return this.formatFullDate(date);
    }

    // Less than 1 minute
    if (diff < 60000) {
      return this.translate('just_now');
    }

    // Less than 1 hour
    if (diff < 3600000) {
      const minutes = Math.floor(diff / 60000);
      return `${minutes} ${this.translate('minutes_ago')}`;
    }

    // Less than 24 hours
    if (diff < 86400000) {
      const hours = Math.floor(diff / 3600000);
      return `${hours} ${this.translate('hours_ago')}`;
    }

    // Less than 7 days
    if (diff < 604800000) {
      const days = Math.floor(diff / 86400000);
      return `${days} ${this.translate('days_ago', days)}`;
    }

    // More than 7 days
    return this.formatFullDate(date);
  }

  /**
   * Translate key to current locale
   * @param {string} key - Translation key
   * @param {number} count - Count for pluralization
   * @returns {string} Translated string
   */
  translate(key, count = null) {
    const translations = this.translations[this.locale] || this.translations['en'];
    let translation = translations[key] || key;

    // Handle pluralization for Ukrainian
    if (this.locale === 'uk' && count !== null) {
      translation = this.ukrainianPluralize(key, count);
    }

    return translation;
  }

  /**
   * Ukrainian pluralization rules
   * @param {string} key - Translation key
   * @param {number} count - Count
   * @returns {string} Pluralized string
   */
  ukrainianPluralize(key, count) {
    const plurals = {
      minutes_ago: ['хвилину тому', 'хвилини тому', 'хвилин тому'],
      hours_ago: ['годину тому', 'години тому', 'годин тому'],
      days_ago: ['день тому', 'дні тому', 'днів тому']
    };

    if (!plurals[key]) {
      return this.translations.uk[key] || key;
    }

    const forms = plurals[key];
    const n = Math.abs(count);

    if (n % 10 === 1 && n % 100 !== 11) {
      return forms[0];
    } else if (n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 10 || n % 100 >= 20)) {
      return forms[1];
    } else {
      return forms[2];
    }
  }

  /**
   * Format duration in milliseconds to readable string
   * @param {number} ms - Duration in milliseconds
   * @returns {string} Formatted duration
   */
  formatDuration(ms) {
    const seconds = Math.floor(ms / 1000);
    const minutes = Math.floor(seconds / 60);
    const hours = Math.floor(minutes / 60);
    const days = Math.floor(hours / 24);

    if (days > 0) {
      return `${days}d ${hours % 24}h`;
    } else if (hours > 0) {
      return `${hours}h ${minutes % 60}m`;
    } else if (minutes > 0) {
      return `${minutes}m ${seconds % 60}s`;
    } else {
      return `${seconds}s`;
    }
  }

  /**
   * Parse date from various formats
   * @param {string|Date} input - Date input
   * @returns {Date|null} Parsed date or null
   */
  parseDate(input) {
    try {
      if (input instanceof Date) {
        return input;
      }

      const date = new Date(input);
      if (isNaN(date.getTime())) {
        return null;
      }

      return date;
    } catch {
      return null;
    }
  }
}

// Create singleton instance
export const dateFormatter = new DateFormatter('en');

// Auto-detect locale from browser
if (typeof navigator !== 'undefined') {
  const browserLang = navigator.language.split('-')[0];
  if (['en', 'uk', 'pl'].includes(browserLang)) {
    dateFormatter.setLocale(browserLang);
  }
}
