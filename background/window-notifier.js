/**
 * Window Notifier - Creates mini browser windows for notifications
 * Part of PROMPT 3 implementation
 */

// Active intervals for bring-to-front feature
const activeIntervals = new Map();

/**
 * Creates a mini browser window with notification
 * @param {Object} config - Notification configuration
 * @returns {Promise<number>} - Window ID
 */
export async function createMiniWindow(config) {
  try {
    // 1. Build URL with parameters
    const params = new URLSearchParams({
      id: config.id,
      title: config.title,
      message: config.message,
      type: config.type,
      typeEmoji: config.typeEmoji,
      typeColor: config.typeColor,
      createdOn: config.createdOn,
      sourceUrl: config.sourceUrl,
      isVisa: config.isVisa.toString(),
      visaOptions: JSON.stringify(config.visaOptions),
      autoCloseTimeout: config.autoCloseTimeout.toString(),
      currentShowCount: config.currentShowCount.toString(),
      repeatCount: config.repeatCount.toString()
    });

    const url = chrome.runtime.getURL(`pages/notification-popup.html?${params.toString()}`);

    // 2. Get screen dimensions
    const { width: screenWidth, height: screenHeight } = await getScreenDimensions();

    // 3. Calculate cascading position
    const position = calculateCascadingPosition(
      config.currentShowCount,
      screenWidth,
      screenHeight
    );

    // 4. Calculate window size
    const windowSize = calculateWindowSize(config);

    // 5. Create window via Chrome API
    const window = await chrome.windows.create({
      url: url,
      type: 'popup',
      width: windowSize.width,
      height: windowSize.height,
      top: position.top,
      left: position.left,
      focused: true
    });

    console.log(`[WindowNotifier] Mini window created: ${window.id} for notification ${config.id}`);

    // 6. Track notification show
    await trackNotificationShow(config.id, window.id);

    // 7. Auto-close timer (if configured)
    if (config.autoCloseTimeout > 0) {
      scheduleAutoClose(window.id, config.autoCloseTimeout);
    }

    // 8. Bring to front timer (for repeat shows)
    if (config.currentShowCount < config.repeatCount || config.repeatCount === Infinity) {
      scheduleBringToFront(window.id, config);
    }

    return window.id;
  } catch (error) {
    console.error('[WindowNotifier] Failed to create mini window:', error);
    throw error;
  }
}

/**
 * Get screen dimensions using Chrome display API
 */
async function getScreenDimensions() {
  return new Promise((resolve) => {
    chrome.system.display.getInfo((displays) => {
      if (displays && displays.length > 0) {
        const primaryDisplay = displays[0];
        resolve({
          width: primaryDisplay.bounds.width,
          height: primaryDisplay.bounds.height
        });
      } else {
        // Fallback to default dimensions
        resolve({ width: 1920, height: 1080 });
      }
    });
  });
}

/**
 * Calculate cascading position for multiple windows
 * @param {number} showCount - Current show count
 * @param {number} screenWidth - Screen width
 * @param {number} screenHeight - Screen height
 * @returns {Object} - {top, left}
 */
function calculateCascadingPosition(showCount, screenWidth, screenHeight) {
  const baseTop = 100;
  const baseLeft = screenWidth - 400 - 20; // Right side of screen

  const offsetStep = 30; // Offset for each window
  const offset = (showCount % 5) * offsetStep; // Max 5 levels of cascade

  return {
    top: baseTop + offset,
    left: baseLeft - offset
  };
}

/**
 * Calculate window size based on content
 * @param {Object} config - Notification config
 * @returns {Object} - {width, height}
 */
function calculateWindowSize(config) {
  const baseWidth = 350;
  const baseHeight = 180;

  // Extra height for Visa dropdown
  const visaHeight = config.isVisa ? 60 : 0;

  // Extra height for long message
  const messageLinesEstimate = Math.ceil(config.message.length / 50);
  const messageHeight = Math.min(messageLinesEstimate * 20, 60);

  return {
    width: baseWidth,
    height: baseHeight + visaHeight + messageHeight
  };
}

/**
 * Track notification show in storage
 */
async function trackNotificationShow(notificationId, windowId) {
  try {
    const { popupState } = await chrome.storage.local.get('popupState');
    const state = popupState || { active: {}, history: [] };

    state.active[notificationId] = {
      windowId: windowId,
      shownAt: new Date().toISOString()
    };

    await chrome.storage.local.set({ popupState: state });
  } catch (error) {
    console.error('[WindowNotifier] Failed to track notification show:', error);
  }
}

/**
 * Schedule auto-close timer
 * @param {number} windowId - Window ID
 * @param {number} timeoutSeconds - Timeout in seconds
 */
function scheduleAutoClose(windowId, timeoutSeconds) {
  setTimeout(async () => {
    try {
      await chrome.windows.remove(windowId);
      console.log(`[WindowNotifier] Auto-closed window ${windowId}`);
    } catch (error) {
      // Window already closed
      console.debug(`[WindowNotifier] Window ${windowId} already closed`);
    }
  }, timeoutSeconds * 1000);
}

/**
 * Schedule bring-to-front timer for repeat shows
 * @param {number} windowId - Window ID
 * @param {Object} config - Notification config
 */
function scheduleBringToFront(windowId, config) {
  const intervalSeconds = config.bringToFrontInterval;

  const intervalId = setInterval(async () => {
    try {
      // Check if window still exists
      const window = await chrome.windows.get(windowId);

      if (window) {
        // Bring to front
        await chrome.windows.update(windowId, { focused: true });
        console.log(`[WindowNotifier] Brought window ${windowId} to front`);

        // Update show count
        config.currentShowCount++;

        // Check if reached limit
        if (config.currentShowCount >= config.repeatCount && config.repeatCount !== Infinity) {
          clearInterval(intervalId);
          activeIntervals.delete(windowId);
          console.log(`[WindowNotifier] Reached repeat limit for window ${windowId}`);
        }
      } else {
        clearInterval(intervalId);
        activeIntervals.delete(windowId);
      }
    } catch (error) {
      // Window closed
      clearInterval(intervalId);
      activeIntervals.delete(windowId);
      console.debug(`[WindowNotifier] Window ${windowId} closed, stopping bring-to-front`);
    }
  }, intervalSeconds * 1000);

  // Store interval ID
  activeIntervals.set(windowId, intervalId);
}

/**
 * Cancel bring-to-front for a window
 * @param {number} windowId - Window ID
 */
export function cancelBringToFront(windowId) {
  const intervalId = activeIntervals.get(windowId);
  if (intervalId) {
    clearInterval(intervalId);
    activeIntervals.delete(windowId);
    console.log(`[WindowNotifier] Cancelled bring-to-front for window ${windowId}`);
  }
}

/**
 * Close all active mini windows
 */
export async function closeAllMiniWindows() {
  const { popupState } = await chrome.storage.local.get('popupState');
  if (!popupState || !popupState.active) return;

  const windowIds = Object.values(popupState.active).map(item => item.windowId);

  for (const windowId of windowIds) {
    try {
      await chrome.windows.remove(windowId);
      cancelBringToFront(windowId);
    } catch (error) {
      console.debug(`[WindowNotifier] Failed to close window ${windowId}:`, error);
    }
  }

  // Clear active state
  await chrome.storage.local.set({
    popupState: { active: {}, history: popupState.history || [] }
  });

  console.log('[WindowNotifier] Closed all mini windows');
}
