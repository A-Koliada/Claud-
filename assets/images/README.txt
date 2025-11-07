IMAGE PLACEHOLDERS
==================

This directory should contain image files used in the extension.

Required images:
- logo.png - Creatio logo (for popup footer and notification windows)
- denvento-logo.png - Denvento logo (for branding)
- empty-state.svg - Empty state illustration (for no notifications view)

These images are referenced in:
- pages/notification-popup.html
- Various UI components

For now, the extension will work without these images.
HTML img tags have onerror="this.style.display='none'" to hide missing images gracefully.

Design Guidelines:
- Use transparent backgrounds where appropriate
- Optimize file sizes for web
- Use SVG for scalable graphics
- Use PNG for photos/logos with transparency
