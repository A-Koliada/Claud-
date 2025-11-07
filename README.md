# Creatio Notifications - Chrome Extension

Desktop notifications and management for Creatio CRM

## 📋 Project Status

This is the initial implementation of the Creatio Notifications Chrome Extension based on PROMPT 1: Architecture and Structure.

**Version:** 1.0.1
**Manifest:** V3
**Status:** ✅ Core architecture implemented

## 🏗️ Architecture

The extension follows a modular architecture with clear separation of concerns:

### Core Components

- **Service Worker** (`background/service-worker.js`) - Main background script coordinating all functionality
- **Storage Layer** - IndexedDB for notifications, chrome.storage for settings
- **Utilities** - Logger, error handler, validators, date formatter
- **Event Bus** - Centralized event-driven communication

### User Interface

- **Popup** - Main extension interface with notification list and quick settings
- **Options Page** - Full settings configuration
- **Feedback Page** - User feedback and testing tools (includes test notification buttons)
- **Notification Popup** - Mini-window for displaying individual notifications

## 🚀 Features Implemented

### ✅ Core Functionality

- [x] Manifest V3 configuration
- [x] Service Worker with ES6 modules
- [x] IndexedDB for notifications storage
- [x] chrome.storage for settings (sync and local)
- [x] Event-driven architecture with Event Bus
- [x] Comprehensive error handling and logging

### ✅ Storage System

- [x] IndexedDB Manager for notifications
- [x] Settings Store (chrome.storage.sync)
- [x] Cache Manager (chrome.storage.local)
- [x] Migration system for version updates

### ✅ User Interface

- [x] Extension popup with tabs (Notifications, Options, Feedback)
- [x] Notification list with filters (All, Unread, Read)
- [x] Options page with full settings
- [x] Feedback page with test notification buttons
- [x] Notification popup window (mini-window)
- [x] Instructions page

### ✅ Testing Features

- [x] Test notification creation (all 6 types: Visa, Reminder, System, Email, Custom, ESN)
- [x] Test button on Feedback tab
- [x] Multiple test buttons on Feedback page for each notification type
- [x] Test notifications create popup windows and appear in notification list

### ✅ Utilities

- [x] Centralized logger with export functionality
- [x] Error handler with classification
- [x] Validators for all settings
- [x] Date formatter with localization
- [x] Helper functions library

## 📦 Project Structure

```
creatio-notifications/
├── manifest.json                    # Extension manifest
├── background/                      # Background scripts
│   ├── service-worker.js           # Main service worker
│   └── event-bus.js                # Event bus
├── popup/                          # Extension popup
│   ├── popup.html
│   ├── popup.js
│   └── popup.css
├── options/                        # Settings page
│   ├── options.html
│   ├── options.js
│   └── options.css
├── pages/                          # Additional pages
│   ├── feedback.html               # Feedback page with test buttons
│   ├── feedback.js
│   ├── feedback.css
│   ├── instructions.html           # Instructions
│   ├── notification-popup.html     # Notification popup window
│   ├── notification-popup.js
│   └── notification-popup.css
├── storage/                        # Storage layer
│   ├── db-manager.js               # IndexedDB manager
│   ├── settings-store.js           # Settings storage
│   ├── cache-manager.js            # Cache manager
│   └── migrations.js               # DB migrations
├── utils/                          # Utilities
│   ├── logger.js                   # Centralized logging
│   ├── error-handler.js            # Error handling
│   ├── validators.js               # Input validation
│   ├── date-formatter.js           # Date formatting
│   └── helpers.js                  # Helper functions
└── assets/                         # Assets
    ├── icons/                      # Extension icons (TODO: add PNGs)
    ├── images/                     # Images
    └── locales/                    # Localization files
```

## 🧪 Testing the Extension

### Load Extension in Chrome

1. Open Chrome and navigate to `chrome://extensions/`
2. Enable "Developer mode" (toggle in top right)
3. Click "Load unpacked"
4. Select the `creatio-notifications` directory
5. The extension should appear in your extensions list

### Test Notifications

**Important:** You can test notifications WITHOUT connecting to Creatio!

1. Click the extension icon in your browser toolbar
2. Go to the "Feedback" tab
3. Click "🧪 Create Test Notification" button
4. Or open the Feedback page (via "Send Feedback" button) for more test options:
   - ✍️ Create Test Visa
   - 🔔 Create Test Reminder
   - ⚙️ Create Test System Notification
   - 📧 Create Test Email Notification
   - ⭐ Create Test Custom Notification
   - 💬 Create Test ESN Notification

**What happens:**
- A test notification is created in the extension database
- A popup window appears (or system notification, based on settings)
- The notification appears in the extension's notification list
- The badge counter is updated

### Configure Settings

1. Click the settings gear icon or go to "Options" tab
2. Configure:
   - Creatio URL (optional for testing)
   - Delivery mode (Mini Window / System Notification)
   - Auto-close timeout
   - Notification types and colors
3. Click "Save Settings"

## ⚠️ Known Limitations

### Icons

The extension currently references icon files that need to be created:
- `assets/icons/icon-16.png`
- `assets/icons/icon-32.png`
- `assets/icons/icon-48.png`
- `assets/icons/icon-128.png`

**Workaround:** Extension will work without icons, but Chrome may show default icon.

### Localization

Localization files are referenced but not yet created:
- `assets/locales/en.json`
- `assets/locales/uk.json`
- `assets/locales/pl.json`

**Workaround:** Extension uses hardcoded English strings.

### Creatio API Integration

The Creatio API integration (PROMPT 4) is not yet implemented. Current functionality:
- ✅ Test notifications work
- ✅ Local storage and management work
- ❌ Real sync with Creatio not implemented
- ❌ Authentication via Creatio cookies not implemented

## 🔜 Next Steps

This implementation completes **PROMPT 1** - Architecture and Structure. Next prompts to implement:

1. **PROMPT 2:** UI Design and Components
2. **PROMPT 3:** Popup Windows (mini-windows and system notifications)
3. **PROMPT 4:** Creatio API Integration (authentication, sync, CRUD operations)

## 📝 Development Notes

### Key Design Decisions

1. **ES6 Modules:** Using `type: "module"` in Service Worker for better code organization
2. **IndexedDB:** Primary storage for notifications (unlimited capacity)
3. **chrome.storage.sync:** Settings that sync across devices
4. **chrome.storage.local:** Temporary state and cache
5. **Event Bus:** Centralized communication pattern for loose coupling

### Settings Structure

```javascript
{
  creatioUrl: string,
  contactId: string | null,
  notificationTimeout: number,       // 0 = manual
  bringToFrontInterval: number,      // seconds
  repeatCount: number,               // 0-20
  deliveryMode: 'miniWindow' | 'systemNotification',
  language: 'en' | 'uk' | 'pl',
  notificationColors: { ... },
  notificationTypesEnabled: { ... }
}
```

### Notification Structure

```javascript
{
  Id: string,                        // GUID
  CreatedOn: string,                 // ISO timestamp
  ModifiedOn: string,
  DnTitle: string,
  DnMessage: string,
  DnNotificationTypeId: string,
  DnNotificationTypeName: string,
  DnSourceUrl: string,
  DnContactId: string,
  DnIsRead: boolean,
  DnDateRead: string | null,
  DnPriority: number,
  DnDelete: boolean,
  DnVisaPositive: boolean,
  DnVisaNegative: boolean,
  DnVisaCanceled: boolean,
  _localModifiedOn: string,
  _syncStatus: 'synced' | 'pending' | 'error' | 'test',
  _showCount: number
}
```

## 🤝 Contributing

This extension is developed by Denvento for Creatio CRM integration.

## 📄 License

Copyright © 2025 Denvento. All rights reserved.

---

**Built with:** Chrome Extension Manifest V3, IndexedDB, ES6 Modules
**Status:** Core architecture complete, ready for API integration
