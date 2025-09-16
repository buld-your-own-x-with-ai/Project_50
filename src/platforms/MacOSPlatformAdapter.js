const PlatformAdapter = require('./PlatformAdapter');

/**
 * macOS-specific platform adapter for wallpaper mode functionality
 * Handles macOS-specific window level and workspace visibility
 */
class MacOSPlatformAdapter extends PlatformAdapter {
  constructor() {
    super();
    this.isWallpaperModeActive = false;
  }

  /**
   * Configure the window to behave as a wallpaper-level window on macOS
   * @param {BrowserWindow} window - The Electron BrowserWindow instance
   * @returns {Promise<void>}
   */
  async setWallpaperLevel(window) {
    try {
      // Set window to desktop level (-1) on macOS
      window.setLevel(-1);
      
      // Ensure window is not always on top
      window.setAlwaysOnTop(false);
      
      // Move window to the lowest z-order level
      window.lower();
      
      this.isWallpaperModeActive = true;
      
      console.log('macOS wallpaper level set successfully');
    } catch (error) {
      console.error('Failed to set macOS wallpaper level:', error);
      throw new Error(`Failed to set wallpaper level on macOS: ${error.message}`);
    }
  }

  /**
   * Configure dock behavior for the window on macOS
   * @param {BrowserWindow} window - The Electron BrowserWindow instance
   * @param {boolean} showInTaskbar - Whether to show the window in dock
   * @returns {Promise<void>}
   */
  async configureTaskbarBehavior(window, showInTaskbar = false) {
    try {
      // macOS uses dock instead of taskbar
      window.setSkipTaskbar(!showInTaskbar);
      
      console.log(`macOS dock visibility set to: ${showInTaskbar}`);
    } catch (error) {
      console.error('Failed to configure macOS dock behavior:', error);
      throw new Error(`Failed to configure dock behavior on macOS: ${error.message}`);
    }
  }

  /**
   * Handle macOS-specific desktop integration features
   * @param {BrowserWindow} window - The Electron BrowserWindow instance
   * @returns {Promise<void>}
   */
  async handleDesktopIntegration(window) {
    try {
      // Set window to be visible on all workspaces
      window.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });
      
      // Prevent window from being moved or resized
      this._preventWindowManipulation(window);
      
      // Handle focus events to maintain wallpaper behavior
      this._setupFocusHandling(window);
      
      // Setup mission control integration
      this._setupMissionControlIntegration(window);
      
      console.log('macOS desktop integration configured');
    } catch (error) {
      console.error('Failed to configure macOS desktop integration:', error);
      throw new Error(`Failed to configure desktop integration on macOS: ${error.message}`);
    }
  }

  /**
   * Get macOS-specific window options for wallpaper mode
   * @returns {Object} macOS-specific window options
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
      closable: true,
      focusable: false,
      show: false, // Don't show immediately
      fullscreenable: false,
      webPreferences: {
        nodeIntegration: true,
        contextIsolation: false,
        enableRemoteModule: true,
        webSecurity: false
      }
    };
  }

  /**
   * Handle window focus events in wallpaper mode on macOS
   * @param {BrowserWindow} window - The Electron BrowserWindow instance
   * @param {boolean} focused - Whether the window should be focused
   * @returns {Promise<void>}
   */
  async handleFocus(window, focused) {
    try {
      if (this.isWallpaperModeActive && focused) {
        // In wallpaper mode, immediately blur the window and reset level
        window.blur();
        window.setLevel(-1);
        window.lower();
      }
    } catch (error) {
      console.error('Failed to handle macOS focus event:', error);
      throw new Error(`Failed to handle focus on macOS: ${error.message}`);
    }
  }

  /**
   * Get the platform name this adapter supports
   * @returns {string} Platform name
   */
  static getPlatformName() {
    return 'darwin';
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
        // Immediately blur and reset level when window gains focus
        setTimeout(() => {
          window.blur();
          window.setLevel(-1);
          window.lower();
        }, 0);
      }
    });

    window.on('show', () => {
      if (this.isWallpaperModeActive) {
        // Ensure window is at desktop level when shown
        window.setLevel(-1);
        window.lower();
        window.setAlwaysOnTop(false);
      }
    });
  }

  /**
   * Setup mission control integration for better desktop behavior
   * @private
   * @param {BrowserWindow} window - The Electron BrowserWindow instance
   */
  _setupMissionControlIntegration(window) {
    // Ensure window doesn't interfere with mission control
    window.on('enter-full-screen', () => {
      if (this.isWallpaperModeActive) {
        // Exit full screen if in wallpaper mode
        window.setFullScreen(false);
      }
    });

    // Handle workspace changes
    window.on('app-command', (event, command) => {
      if (this.isWallpaperModeActive && command === 'browser-forward') {
        // Prevent navigation commands in wallpaper mode
        event.preventDefault();
      }
    });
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
      window.setLevel(0); // Normal window level
      window.setVisibleOnAllWorkspaces(false);
      
      console.log('macOS wallpaper mode disabled');
    } catch (error) {
      console.error('Failed to disable macOS wallpaper mode:', error);
      throw new Error(`Failed to disable wallpaper mode on macOS: ${error.message}`);
    }
  }

  /**
   * Set window to be visible on all workspaces
   * @param {BrowserWindow} window - The Electron BrowserWindow instance
   * @param {boolean} visible - Whether window should be visible on all workspaces
   * @returns {Promise<void>}
   */
  async setVisibleOnAllWorkspaces(window, visible = true) {
    try {
      window.setVisibleOnAllWorkspaces(visible, { visibleOnFullScreen: true });
      console.log(`macOS workspace visibility set to: ${visible}`);
    } catch (error) {
      console.error('Failed to set macOS workspace visibility:', error);
      throw new Error(`Failed to set workspace visibility on macOS: ${error.message}`);
    }
  }
}

module.exports = MacOSPlatformAdapter;