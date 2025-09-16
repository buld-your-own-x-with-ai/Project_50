/**
 * Abstract base class for platform-specific window management
 * Defines the interface that all platform adapters must implement
 */
class PlatformAdapter {
  constructor() {
    if (this.constructor === PlatformAdapter) {
      throw new Error('PlatformAdapter is an abstract class and cannot be instantiated directly');
    }
  }

  /**
   * Configure the window to behave as a wallpaper-level window
   * @param {BrowserWindow} window - The Electron BrowserWindow instance
   * @returns {Promise<void>}
   */
  async setWallpaperLevel(window) {
    throw new Error('setWallpaperLevel method must be implemented by platform adapter');
  }

  /**
   * Configure taskbar/dock behavior for the window
   * @param {BrowserWindow} window - The Electron BrowserWindow instance
   * @param {boolean} showInTaskbar - Whether to show the window in taskbar/dock
   * @returns {Promise<void>}
   */
  async configureTaskbarBehavior(window, showInTaskbar = false) {
    throw new Error('configureTaskbarBehavior method must be implemented by platform adapter');
  }

  /**
   * Handle platform-specific desktop integration features
   * @param {BrowserWindow} window - The Electron BrowserWindow instance
   * @returns {Promise<void>}
   */
  async handleDesktopIntegration(window) {
    throw new Error('handleDesktopIntegration method must be implemented by platform adapter');
  }

  /**
   * Get platform-specific window options for wallpaper mode
   * @returns {Object} Platform-specific window options
   */
  getWallpaperWindowOptions() {
    throw new Error('getWallpaperWindowOptions method must be implemented by platform adapter');
  }

  /**
   * Handle window focus events in wallpaper mode
   * @param {BrowserWindow} window - The Electron BrowserWindow instance
   * @param {boolean} focused - Whether the window should be focused
   * @returns {Promise<void>}
   */
  async handleFocus(window, focused) {
    throw new Error('handleFocus method must be implemented by platform adapter');
  }

  /**
   * Get the platform name this adapter supports
   * @returns {string} Platform name ('win32', 'darwin', 'linux')
   */
  static getPlatformName() {
    throw new Error('getPlatformName static method must be implemented by platform adapter');
  }
}

module.exports = PlatformAdapter;