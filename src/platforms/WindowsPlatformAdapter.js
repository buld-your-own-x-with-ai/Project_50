const PlatformAdapter = require('./PlatformAdapter');

/**
 * Windows-specific platform adapter for wallpaper mode functionality
 * Handles Windows-specific window level and taskbar behavior
 */
class WindowsPlatformAdapter extends PlatformAdapter {
  constructor() {
    super();
    this.isWallpaperModeActive = false;
  }

  /**
   * Configure the window to behave as a wallpaper-level window on Windows
   * @param {BrowserWindow} window - The Electron BrowserWindow instance
   * @returns {Promise<void>}
   */
  async setWallpaperLevel(window) {
    try {
      // Set window to be behind all other windows
      window.setAlwaysOnTop(false);
      
      // Move window to the lowest z-order level
      window.lower();
      
      // Ensure window stays at desktop level
      window.blur();
      
      this.isWallpaperModeActive = true;
      
      console.log('Windows wallpaper level set successfully');
    } catch (error) {
      console.error('Failed to set Windows wallpaper level:', error);
      throw new Error(`Failed to set wallpaper level on Windows: ${error.message}`);
    }
  }

  /**
   * Configure taskbar behavior for the window on Windows
   * @param {BrowserWindow} window - The Electron BrowserWindow instance
   * @param {boolean} showInTaskbar - Whether to show the window in taskbar
   * @returns {Promise<void>}
   */
  async configureTaskbarBehavior(window, showInTaskbar = false) {
    try {
      // Windows-specific taskbar configuration
      window.setSkipTaskbar(!showInTaskbar);
      
      console.log(`Windows taskbar visibility set to: ${showInTaskbar}`);
    } catch (error) {
      console.error('Failed to configure Windows taskbar behavior:', error);
      throw new Error(`Failed to configure taskbar behavior on Windows: ${error.message}`);
    }
  }

  /**
   * Handle Windows-specific desktop integration features
   * @param {BrowserWindow} window - The Electron BrowserWindow instance
   * @returns {Promise<void>}
   */
  async handleDesktopIntegration(window) {
    try {
      // Prevent window from being moved or resized
      this._preventWindowManipulation(window);
      
      // Handle focus events to maintain wallpaper behavior
      this._setupFocusHandling(window);
      
      // Ensure window doesn't interfere with desktop shortcuts
      this._setupDesktopShortcutProtection(window);
      
      console.log('Windows desktop integration configured');
    } catch (error) {
      console.error('Failed to configure Windows desktop integration:', error);
      throw new Error(`Failed to configure desktop integration on Windows: ${error.message}`);
    }
  }

  /**
   * Get Windows-specific window options for wallpaper mode
   * @returns {Object} Windows-specific window options
   */
  getWallpaperWindowOptions() {
    return {
      frame: false,
      transparent: true,
      alwaysOnTop: false,
      skipTaskbar: true,
      resizable: false,
      movable: false,
      minimizable: false,
      maximizable: false,
      focusable: false,
      show: false, // Don't show immediately
      webPreferences: {
        nodeIntegration: true,
        contextIsolation: false,
        enableRemoteModule: true,
        webSecurity: false
      }
    };
  }

  /**
   * Handle window focus events in wallpaper mode on Windows
   * @param {BrowserWindow} window - The Electron BrowserWindow instance
   * @param {boolean} focused - Whether the window should be focused
   * @returns {Promise<void>}
   */
  async handleFocus(window, focused) {
    try {
      if (this.isWallpaperModeActive && focused) {
        // In wallpaper mode, immediately blur the window to maintain background behavior
        window.blur();
        window.lower();
      }
    } catch (error) {
      console.error('Failed to handle Windows focus event:', error);
      throw new Error(`Failed to handle focus on Windows: ${error.message}`);
    }
  }

  /**
   * Get the platform name this adapter supports
   * @returns {string} Platform name
   */
  static getPlatformName() {
    return 'win32';
  }

  /**
   * Prevent window from being moved or resized
   * @private
   * @param {BrowserWindow} window - The Electron BrowserWindow instance
   */
  _preventWindowManipulation(window) {
    const { screen } = require('electron');
    const primaryDisplay = screen.getPrimaryDisplay();
    const { width, height } = primaryDisplay.bounds;

    // Prevent window movement
    window.on('move', (event) => {
      event.preventDefault();
      window.setPosition(0, 0);
    });

    // Prevent window resizing
    window.on('resize', (event) => {
      event.preventDefault();
      window.setSize(width, height);
    });
  }

  /**
   * Setup focus handling to maintain wallpaper behavior
   * @private
   * @param {BrowserWindow} window - The Electron BrowserWindow instance
   */
  _setupFocusHandling(window) {
    window.on('focus', () => {
      if (this.isWallpaperModeActive) {
        // Immediately blur and lower the window when it gains focus
        setTimeout(() => {
          window.blur();
          window.lower();
        }, 0);
      }
    });

    window.on('show', () => {
      if (this.isWallpaperModeActive) {
        // Ensure window is at the bottom when shown
        window.lower();
        window.setAlwaysOnTop(false);
      }
    });
  }

  /**
   * Setup desktop shortcut protection to ensure clicks pass through when appropriate
   * @private
   * @param {BrowserWindow} window - The Electron BrowserWindow instance
   */
  _setupDesktopShortcutProtection(window) {
    // Enable mouse events for interaction but ensure proper layering
    window.setIgnoreMouseEvents(false);
    
    // Additional Windows-specific desktop integration could be added here
    // For example, detecting when clicks should pass through to desktop icons
  }

  /**
   * Check if wallpaper mode is currently active
   * @returns {boolean} True if wallpaper mode is active
   */
  isWallpaperModeEnabled() {
    return this.isWallpaperModeActive;
  }

  /**
   * Disable wallpaper mode and restore normal window behavior
   * @param {BrowserWindow} window - The Electron BrowserWindow instance
   * @returns {Promise<void>}
   */
  async disableWallpaperMode(window) {
    try {
      this.isWallpaperModeActive = false;
      
      // Restore normal window behavior
      window.setSkipTaskbar(false);
      window.setAlwaysOnTop(false);
      
      console.log('Windows wallpaper mode disabled');
    } catch (error) {
      console.error('Failed to disable Windows wallpaper mode:', error);
      throw new Error(`Failed to disable wallpaper mode on Windows: ${error.message}`);
    }
  }
}

module.exports = WindowsPlatformAdapter;