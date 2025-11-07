/**
 * Centralized logging utility for Creatio Notifications Extension
 * Supports different log levels and log export functionality
 */

class Logger {
  constructor() {
    this.logLevel = 'info'; // 'debug' | 'info' | 'warn' | 'error'
    this.maxLogSize = 1000; // Maximum log entries in history
    this.logs = [];
  }

  /**
   * Initialize logger and load log level from storage
   */
  async initialize() {
    try {
      const { logLevel } = await chrome.storage.local.get('logLevel');
      if (logLevel) {
        this.logLevel = logLevel;
      }
    } catch (error) {
      console.error('Failed to initialize logger:', error);
    }
  }

  /**
   * Log debug message
   * @param {string} message - Log message
   * @param {*} data - Additional data
   */
  debug(message, data = null) {
    this.log('debug', message, data);
  }

  /**
   * Log info message
   * @param {string} message - Log message
   * @param {*} data - Additional data
   */
  info(message, data = null) {
    this.log('info', message, data);
  }

  /**
   * Log warning message
   * @param {string} message - Log message
   * @param {*} data - Additional data
   */
  warn(message, data = null) {
    this.log('warn', message, data);
  }

  /**
   * Log error message
   * @param {string} message - Log message
   * @param {Error|*} error - Error object or data
   */
  error(message, error = null) {
    this.log('error', message, error);
  }

  /**
   * Core logging function
   * @param {string} level - Log level
   * @param {string} message - Log message
   * @param {*} data - Additional data
   */
  log(level, message, data) {
    const timestamp = new Date().toISOString();
    const logEntry = {
      timestamp,
      level,
      message,
      data: data ? this.serializeData(data) : null
    };

    // Add to logs array
    this.logs.push(logEntry);

    // Limit size
    if (this.logs.length > this.maxLogSize) {
      this.logs.shift();
    }

    // Output to console based on log level
    const consoleMethod = console[level] || console.log;
    consoleMethod(`[${timestamp}] [${level.toUpperCase()}] ${message}`, data || '');

    // Persist logs periodically
    this.persistLogs();
  }

  /**
   * Serialize data for logging (handle circular references)
   * @param {*} data - Data to serialize
   * @returns {string} Serialized data
   */
  serializeData(data) {
    try {
      return JSON.stringify(data, null, 2);
    } catch (error) {
      // Handle circular references
      try {
        const seen = new WeakSet();
        return JSON.stringify(data, (key, value) => {
          if (typeof value === 'object' && value !== null) {
            if (seen.has(value)) {
              return '[Circular]';
            }
            seen.add(value);
          }
          return value;
        }, 2);
      } catch {
        return String(data);
      }
    }
  }

  /**
   * Persist recent logs to chrome.storage.local
   */
  async persistLogs() {
    try {
      // Store only last 100 logs
      const recentLogs = this.logs.slice(-100);
      await chrome.storage.local.set({ recentLogs });
    } catch (error) {
      console.error('Failed to persist logs:', error);
    }
  }

  /**
   * Export logs to a text file
   * @returns {Promise<void>}
   */
  async exportLogs() {
    try {
      const logsText = this.logs
        .map(log => `[${log.timestamp}] [${log.level.toUpperCase()}] ${log.message} ${log.data || ''}`)
        .join('\n');

      const blob = new Blob([logsText], { type: 'text/plain' });
      const url = URL.createObjectURL(blob);

      await chrome.downloads.download({
        url: url,
        filename: `creatio-notifications-logs-${Date.now()}.txt`,
        saveAs: true
      });

      this.info('Logs exported successfully');
    } catch (error) {
      this.error('Failed to export logs', error);
    }
  }

  /**
   * Clear all logs
   */
  async clearLogs() {
    this.logs = [];
    try {
      await chrome.storage.local.remove('recentLogs');
      this.info('Logs cleared');
    } catch (error) {
      this.error('Failed to clear logs', error);
    }
  }

  /**
   * Get all logs
   * @returns {Array} All log entries
   */
  getLogs() {
    return this.logs;
  }

  /**
   * Set log level
   * @param {string} level - New log level
   */
  async setLogLevel(level) {
    const validLevels = ['debug', 'info', 'warn', 'error'];
    if (validLevels.includes(level)) {
      this.logLevel = level;
      try {
        await chrome.storage.local.set({ logLevel: level });
        this.info(`Log level set to: ${level}`);
      } catch (error) {
        this.error('Failed to set log level', error);
      }
    } else {
      this.warn(`Invalid log level: ${level}. Valid levels: ${validLevels.join(', ')}`);
    }
  }
}

// Create singleton instance
export const logger = new Logger();

// Initialize on load
if (typeof chrome !== 'undefined' && chrome.storage) {
  logger.initialize();
}
