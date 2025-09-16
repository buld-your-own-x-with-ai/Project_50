const PlatformAdapter = require('./PlatformAdapter');
const os = require('os');

/**
 * Linux-specific platform adapter for wallpaper mode functionality
 * Handles Linux-specific window manager integration and desktop environments
 */
class LinuxPlatformAdapter extends PlatformAdapter {
  constructor() {
    super();
    this.isWallpaperModeActive = false;
    this.desktopEnvironment = this._detectDesktopEnvironment();
  }

  /**
   * Configure the window to behave as a wallpaper-level window on Linux
   * @param {BrowserWindow} window - The Electron BrowserWindow instance
   * @returns {Promise<void>}
   */
  async setWallpaperLevel(window) {
    try {
      // Set window to be behind all other windows
      window.setAlwaysOnTop(false);
      
      // Move window to the lowest z-order level
      window.lower();
      
      // Apply desktop environment specific settings
      await this._applyDesktopEnvironmentSettings(window);
      
      this.isWallpaperModeActive = true;
      
      console.log(`Linux wallpaper level set successfully for ${this.desktopEnvironment}`);
    } catch (error) {
      console.error('Failed to set Linux wallpaper level:', error);
      throw new Error(`Failed to set wallpaper level on Linux: ${error.message}`);
    }
  }

  /**
   * Configure taskbar behavior for the window on Linux
   * @param {BrowserWindow} window - The Electron BrowserWindow instance
   * @param {boolean} showInTaskbar - Whether to show the window in taskbar
   * @returns {Promise<void>}
   */
  async configureTaskbarBehavior(window, showInTaskbar = false) {
    try {
      // Linux taskbar/panel configuration
      window.setSkipTaskbar(!showInTaskbar);
      
      console.log(`Linux taskbar visibility set to: ${showInTaskbar}`);
    } catch (error) {
      console.error('Failed to configure Linux taskbar behavior:', error);
      throw new Error(`Failed to configure taskbar behavior on Linux: ${error.message}`);
    }
  }

  /**
   * Handle Linux-specific desktop integration features
   * @param {BrowserWindow} window - The Electron BrowserWindow instance
   * @returns {Promise<void>}
   */
  async handleDesktopIntegration(window) {
    try {
      // Prevent window from being moved or resized
      this._preventWindowManipulation(window);
      
      // Handle focus events to maintain wallpaper behavior
      this._setupFocusHandling(window);
      
      // Setup desktop environment specific integration
      await this._setupDesktopEnvironmentIntegration(window);
      
      console.log(`Linux desktop integration configured for ${this.desktopEnvironment}`);
    } catch (error) {
      console.error('Failed to configure Linux desktop integration:', error);
      throw new Error(`Failed to configure desktop integration on Linux: ${error.message}`);
    }
  }

  /**
   * Get Linux-specific window options for wallpaper mode
   * @returns {Object} Linux-specific window options
   */
  getWallpaperWindowOptions() {
    const baseOptions = {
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
      webPreferences: {
        nodeIntegration: true,
        contextIsolation: false,
        enableRemoteModule: true,
        webSecurity: false
      }
    };

    // Add desktop environment specific options
    switch (this.desktopEnvironment) {
      case 'GNOME':
        return {
          ...baseOptions,
          type: 'desktop'
        };
      case 'KDE':
        return {
          ...baseOptions,
          type: 'desktop'
        };
      case 'XFCE':
        return {
          ...baseOptions,
          type: 'desktop'
        };
      default:
        return baseOptions;
    }
  }

  /**
   * Handle window focus events in wallpaper mode on Linux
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
      console.error('Failed to handle Linux focus event:', error);
      throw new Error(`Failed to handle focus on Linux: ${error.message}`);
    }
  }

  /**
   * Get the platform name this adapter supports
   * @returns {string} Platform name
   */
  static getPlatformName() {
    return 'linux';
  }

  /**
   * Detect the current desktop environment
   * @private
   * @returns {string} Desktop environment name
   */
  _detectDesktopEnvironment() {
    const env = process.env;
    
    // Check for common desktop environment indicators
    if (env.GNOME_DESKTOP_SESSION_ID || env.GDMSESSION === 'gnome') {
      return 'GNOME';
    }
    
    if (env.KDE_FULL_SESSION || env.DESKTOP_SESSION === 'kde-plasma') {
      return 'KDE';
    }
    
    if (env.DESKTOP_SESSION === 'xfce' || env.XDG_CURRENT_DESKTOP === 'XFCE') {
      return 'XFCE';
    }
    
    if (env.DESKTOP_SESSION === 'unity' || env.XDG_CURRENT_DESKTOP === 'Unity') {
      return 'Unity';
    }
    
    if (env.DESKTOP_SESSION === 'cinnamon' || env.XDG_CURRENT_DESKTOP === 'X-Cinnamon') {
      return 'Cinnamon';
    }
    
    if (env.DESKTOP_SESSION === 'mate' || env.XDG_CURRENT_DESKTOP === 'MATE') {
      return 'MATE';
    }
    
    // Check XDG_CURRENT_DESKTOP as fallback
    if (env.XDG_CURRENT_DESKTOP) {
      return env.XDG_CURRENT_DESKTOP.split(':')[0];
    }
    
    return 'Unknown';
  }

  /**
   * Apply desktop environment specific settings
   * @private
   * @param {BrowserWindow} window - The Electron BrowserWindow instance
   * @returns {Promise<void>}
   */
  async _applyDesktopEnvironmentSettings(window) {
    switch (this.desktopEnvironment) {
      case 'GNOME':
        // GNOME specific settings
        window.setType && window.setType('desktop');
        break;
      case 'KDE':
        // KDE specific settings
        window.setType && window.setType('desktop');
        break;
      case 'XFCE':
        // XFCE specific settings
        window.setType && window.setType('desktop');
        break;
      default:
        // Generic Linux settings
        break;
    }
  }

  /**
   * Setup desktop environment specific integration
   * @private
   * @param {BrowserWindow} window - The Electron BrowserWindow instance
   * @returns {Promise<void>}
   */
  async _setupDesktopEnvironmentIntegration(window) {
    switch (this.desktopEnvironment) {
      case 'GNOME':
        await this._setupGnomeIntegration(window);
        break;
      case 'KDE':
        await this._setupKdeIntegration(window);
        break;
      case 'XFCE':
        await this._setupXfceIntegration(window);
        break;
      default:
        await this._setupGenericLinuxIntegration(window);
        break;
    }
  }

  /**
   * Setup GNOME specific integration
   * @private
   * @param {BrowserWindow} window - The Electron BrowserWindow instance
   * @returns {Promise<void>}
   */
  async _setupGnomeIntegration(window) {
    // GNOME specific window management
    // Ensure window doesn't appear in activities overview
    window.setSkipTaskbar(true);
  }

  /**
   * Setup KDE specific integration
   * @private
   * @param {BrowserWindow} window - The Electron BrowserWindow instance
   * @returns {Promise<void>}
   */
  async _setupKdeIntegration(window) {
    // KDE specific window management
    // Ensure window doesn't appear in task manager
    window.setSkipTaskbar(true);
  }

  /**
   * Setup XFCE specific integration
   * @private
   * @param {BrowserWindow} window - The Electron BrowserWindow instance
   * @returns {Promise<void>}
   */
  async _setupXfceIntegration(window) {
    // XFCE specific window management
    window.setSkipTaskbar(true);
  }

  /**
   * Setup generic Linux integration
   * @private
   * @param {BrowserWindow} window - The Electron BrowserWindow instance
   * @returns {Promise<void>}
   */
  async _setupGenericLinuxIntegration(window) {
    // Generic Linux window management
    window.setSkipTaskbar(true);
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
   * Check if wallpaper mode is currently active
   * @returns {boolean} True if wallpaper mode is active
   */
  isWallpaperModeEnabled() {
    return this.isWallpaperModeActive;
  }

  /**
   * Get the detected desktop environment
   * @returns {string} Desktop environment name
   */
  getDesktopEnvironment() {
    return this.desktopEnvironment;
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
      
      console.log('Linux wallpaper mode disabled');
    } catch (error) {
      console.error('Failed to disable Linux wallpaper mode:', error);
      throw new Error(`Failed to disable wallpaper mode on Linux: ${error.message}`);
    }
  }

  /**
   * Check if the current desktop environment is supported
   * @returns {boolean} True if desktop environment is supported
   */
  isDesktopEnvironmentSupported() {
    const supportedEnvironments = ['GNOME', 'KDE', 'XFCE', 'Unity', 'Cinnamon', 'MATE'];
    return supportedEnvironments.includes(this.desktopEnvironment);
  }
}

module.exports = LinuxPlatformAdapter;