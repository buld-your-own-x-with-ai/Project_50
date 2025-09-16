const { BrowserWindow, screen } = require('electron');
const path = require('path');
const PlatformAdapterFactory = require('../platforms/PlatformAdapterFactory');
const ConfigurationManager = require('../config/ConfigurationManager');

/**
 * WallpaperWindowManager manages the creation and configuration of wallpaper-level windows
 * Handles window lifecycle, screen changes, and wallpaper mode toggling
 */
class WallpaperWindowManager {
  constructor(config = {}) {
    this.window = null;
    this.configManager = new ConfigurationManager();
    this.platformAdapter = null;
    this.isWallpaperMode = false;
    this.savedWindowState = null; // For state restoration
    this.windowState = {
      isWallpaperMode: false,
      bounds: null,
      isInteractive: true,
      zLevel: 0,
      platform: process.platform
    };
    
    // Configuration options
    this.options = {
      isDev: process.env.NODE_ENV === 'development',
      ...config
    };

    // Initialize platform adapter
    try {
      this.platformAdapter = PlatformAdapterFactory.createForCurrentPlatform();
    } catch (error) {
      console.error('Failed to create platform adapter:', error);
      throw error;
    }

    // Bind screen change handler
    this.handleScreenChanges = this.handleScreenChanges.bind(this);
  }

  /**
   * Create wallpaper window with proper configuration
   * @returns {Promise<BrowserWindow>} Created window instance
   */
  async createWallpaperWindow() {
    try {
      // Load configuration
      await this.configManager.loadConfig();
      
      // Load persisted window state
      await this.loadPersistedWindowState();
      
      // Get primary display dimensions
      const primaryDisplay = screen.getPrimaryDisplay();
      const { width, height } = primaryDisplay.bounds;

      // Store initial bounds
      this.windowState.bounds = { x: 0, y: 0, width, height };

      // Create window with base configuration
      this.window = new BrowserWindow({
        width: width,
        height: height,
        x: 0,
        y: 0,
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
        show: false,
        webPreferences: {
          nodeIntegration: false,
          contextIsolation: true,
          enableRemoteModule: false,
          webSecurity: true,
          preload: path.join(__dirname, '../../public/preload.js')
        }
      });

      // Set up window event handlers
      this.setupWindowEventHandlers();

      // Load content
      await this.loadWindowContent();

      // Apply wallpaper mode if enabled
      if (this.configManager.isWallpaperModeEnabled()) {
        await this.enableWallpaperMode();
      }

      // Set up screen change detection
      this.setupScreenChangeDetection();

      return this.window;
    } catch (error) {
      console.error('Failed to create wallpaper window:', error);
      throw error;
    }
  }

  /**
   * Load content into the window
   * @private
   */
  async loadWindowContent() {
    if (!this.window) {
      throw new Error('Window not created');
    }

    if (this.options.isDev) {
      await this.window.loadURL('http://localhost:3000');
    } else {
      await this.window.loadFile(path.join(__dirname, '../../build/index.html'));
    }
  }

  /**
   * Set up window event handlers
   * @private
   */
  setupWindowEventHandlers() {
    if (!this.window) return;

    // Handle window ready
    this.window.once('ready-to-show', () => {
      this.window.show();
      if (this.isWallpaperMode) {
        this.applyWallpaperModeSettings();
      }
    });

    // Handle window closed
    this.window.on('closed', () => {
      this.cleanup();
    });

    // Prevent unauthorized window movement
    this.window.on('move', (event) => {
      if (this.isWallpaperMode) {
        event.preventDefault();
        this.updateWindowPosition();
      }
    });

    // Prevent unauthorized window resizing
    this.window.on('resize', (event) => {
      if (this.isWallpaperMode) {
        event.preventDefault();
        const { width, height } = this.windowState.bounds;
        this.window.setSize(width, height);
      }
    });

    // Handle focus events
    this.window.on('focus', () => {
      if (this.isWallpaperMode) {
        // Immediately blur to maintain wallpaper behavior
        this.window.blur();
      }
    });
  }

  /**
   * Set up screen change detection and handling
   * @private
   */
  setupScreenChangeDetection() {
    // Listen for display changes
    screen.on('display-added', this.handleScreenChanges);
    screen.on('display-removed', this.handleScreenChanges);
    screen.on('display-metrics-changed', this.handleScreenChanges);
  }

  /**
   * Handle screen resolution and display changes
   * @private
   */
  handleScreenChanges() {
    if (!this.window || this.window.isDestroyed()) return;

    try {
      const primaryDisplay = screen.getPrimaryDisplay();
      const { width, height } = primaryDisplay.bounds;

      // Update window state
      this.windowState.bounds = { x: 0, y: 0, width, height };

      // Update window size and position
      this.window.setBounds({ x: 0, y: 0, width, height });

      console.log(`Screen changed: Updated window to ${width}x${height}`);
    } catch (error) {
      console.error('Error handling screen changes:', error);
    }
  }

  /**
   * Update window position to ensure it stays at (0,0)
   */
  updateWindowPosition() {
    if (!this.window || this.window.isDestroyed()) return;

    try {
      const primaryDisplay = screen.getPrimaryDisplay();
      const { width, height } = primaryDisplay.bounds;
      
      this.window.setBounds({ x: 0, y: 0, width, height });
      this.windowState.bounds = { x: 0, y: 0, width, height };
    } catch (error) {
      console.error('Error updating window position:', error);
    }
  }

  /**
   * Enable wallpaper mode with smooth transition
   * @param {Object} options - Transition options
   * @param {number} options.duration - Transition duration in milliseconds
   * @param {boolean} options.animate - Whether to animate the transition
   * @returns {Promise<boolean>} Success status
   */
  async enableWallpaperMode(options = {}) {
    if (!this.window || this.window.isDestroyed()) {
      throw new Error('Window not available for wallpaper mode');
    }

    if (this.isWallpaperMode) {
      console.log('Wallpaper mode already enabled');
      return true;
    }

    const { duration = 300, animate = true } = options;

    try {
      // Store current window state before transition
      await this.saveWindowState();

      // Start smooth transition
      if (animate) {
        await this.performSmoothTransition('enable', duration);
      }

      // Update configuration
      await this.configManager.updateSettings({ enabled: true });

      // Apply platform-specific wallpaper settings
      await this.platformAdapter.setWallpaperLevel(this.window);
      await this.platformAdapter.configureTaskbarBehavior(this.window);
      await this.platformAdapter.handleDesktopIntegration(this.window);

      // Apply wallpaper mode settings
      this.applyWallpaperModeSettings();

      // Update state
      this.isWallpaperMode = true;
      this.windowState.isWallpaperMode = true;

      // Persist the new state
      await this.persistWindowState();

      console.log('Wallpaper mode enabled successfully');
      return true;
    } catch (error) {
      console.error('Failed to enable wallpaper mode:', error);
      // Restore previous state on error
      await this.restoreWindowState();
      return false;
    }
  }

  /**
   * Disable wallpaper mode and return to normal window behavior
   * @param {Object} options - Transition options
   * @param {number} options.duration - Transition duration in milliseconds
   * @param {boolean} options.animate - Whether to animate the transition
   * @returns {Promise<boolean>} Success status
   */
  async disableWallpaperMode(options = {}) {
    if (!this.window || this.window.isDestroyed()) {
      throw new Error('Window not available');
    }

    if (!this.isWallpaperMode) {
      console.log('Wallpaper mode already disabled');
      return true;
    }

    const { duration = 300, animate = true } = options;

    try {
      // Store current window state before transition
      await this.saveWindowState();

      // Start smooth transition
      if (animate) {
        await this.performSmoothTransition('disable', duration);
      }

      // Update configuration
      await this.configManager.updateSettings({ enabled: false });

      // Restore normal window behavior
      this.window.setAlwaysOnTop(false);
      this.window.setSkipTaskbar(false);
      this.window.setFocusable(true);
      this.window.setIgnoreMouseEvents(false);

      // Platform-specific restoration
      if (process.platform === 'darwin') {
        this.window.setLevel(0); // Normal level
        this.window.setVisibleOnAllWorkspaces(false);
      }

      // Update state
      this.isWallpaperMode = false;
      this.windowState.isWallpaperMode = false;

      // Persist the new state
      await this.persistWindowState();

      console.log('Wallpaper mode disabled successfully');
      return true;
    } catch (error) {
      console.error('Failed to disable wallpaper mode:', error);
      // Restore previous state on error
      await this.restoreWindowState();
      return false;
    }
  }

  /**
   * Apply wallpaper mode specific settings
   * @private
   */
  applyWallpaperModeSettings() {
    if (!this.window || this.window.isDestroyed()) return;

    try {
      // Ensure window is at the bottom
      this.window.lower();
      this.window.setAlwaysOnTop(false);
      
      // Enable interactions but maintain wallpaper behavior
      this.window.setIgnoreMouseEvents(false);
      this.window.setFocusable(false);

      // Update position to ensure it covers the entire screen
      this.updateWindowPosition();
    } catch (error) {
      console.error('Error applying wallpaper mode settings:', error);
    }
  }

  /**
   * Get current window instance
   * @returns {BrowserWindow|null} Current window instance
   */
  getWindow() {
    return this.window;
  }

  /**
   * Get current window state
   * @returns {Object} Current window state
   */
  getWindowState() {
    return { ...this.windowState };
  }

  /**
   * Check if wallpaper mode is currently active
   * @returns {boolean} Wallpaper mode status
   */
  isWallpaperModeActive() {
    return this.isWallpaperMode;
  }

  /**
   * Toggle wallpaper mode on/off with smooth transition
   * @param {Object} options - Transition options
   * @returns {Promise<boolean>} Success status
   */
  async toggleWallpaperMode(options = {}) {
    if (this.isWallpaperMode) {
      return await this.disableWallpaperMode(options);
    } else {
      return await this.enableWallpaperMode(options);
    }
  }

  /**
   * Perform smooth transition between modes
   * @param {string} direction - 'enable' or 'disable'
   * @param {number} duration - Transition duration in milliseconds
   * @private
   */
  async performSmoothTransition(direction, duration) {
    if (!this.window || this.window.isDestroyed()) return;

    try {
      const steps = 10;
      const stepDuration = duration / steps;

      if (direction === 'enable') {
        // Gradually fade to wallpaper mode
        for (let i = 0; i <= steps; i++) {
          const opacity = 1 - (i / steps) * 0.1; // Slight fade effect
          
          // Apply gradual changes
          if (i === Math.floor(steps / 2)) {
            // Halfway through, start applying wallpaper properties
            this.window.setAlwaysOnTop(false);
          }
          
          if (i === steps) {
            // Final step - complete wallpaper mode
            this.window.lower();
            this.window.setFocusable(false);
          }

          await this.sleep(stepDuration);
        }
      } else {
        // Gradually restore from wallpaper mode
        for (let i = 0; i <= steps; i++) {
          const progress = i / steps;
          
          // Apply gradual changes
          if (i === Math.floor(steps / 2)) {
            // Halfway through, start restoring normal properties
            this.window.setFocusable(true);
          }
          
          if (i === steps) {
            // Final step - complete normal mode
            this.window.setSkipTaskbar(false);
          }

          await this.sleep(stepDuration);
        }
      }
    } catch (error) {
      console.error('Error during smooth transition:', error);
    }
  }

  /**
   * Save current window state for restoration
   * @private
   */
  async saveWindowState() {
    if (!this.window || this.window.isDestroyed()) return;

    try {
      const bounds = this.window.getBounds();
      const isVisible = this.window.isVisible();
      const isMinimized = this.window.isMinimized();
      const isMaximized = this.window.isMaximized();

      this.savedWindowState = {
        bounds,
        isVisible,
        isMinimized,
        isMaximized,
        isWallpaperMode: this.isWallpaperMode,
        timestamp: Date.now()
      };

      console.log('Window state saved for restoration');
    } catch (error) {
      console.error('Error saving window state:', error);
    }
  }

  /**
   * Restore previously saved window state
   * @private
   */
  async restoreWindowState() {
    if (!this.window || this.window.isDestroyed() || !this.savedWindowState) return;

    try {
      const { bounds, isVisible, isMinimized, isMaximized, isWallpaperMode } = this.savedWindowState;

      // Restore window bounds
      this.window.setBounds(bounds);

      // Restore window visibility state
      if (isMinimized) {
        this.window.minimize();
      } else if (isMaximized) {
        this.window.maximize();
      } else if (isVisible) {
        this.window.show();
      } else {
        this.window.hide();
      }

      // Restore wallpaper mode state
      this.isWallpaperMode = isWallpaperMode;
      this.windowState.isWallpaperMode = isWallpaperMode;

      console.log('Window state restored successfully');
    } catch (error) {
      console.error('Error restoring window state:', error);
    }
  }

  /**
   * Persist current window state to configuration
   * @private
   */
  async persistWindowState() {
    try {
      const stateToSave = {
        windowState: {
          ...this.windowState,
          lastUpdated: Date.now()
        }
      };

      await this.configManager.updateSettings(stateToSave);
      console.log('Window state persisted to configuration');
    } catch (error) {
      console.error('Error persisting window state:', error);
    }
  }

  /**
   * Load persisted window state from configuration
   * @private
   */
  async loadPersistedWindowState() {
    try {
      const config = this.configManager.getCurrentConfig();
      
      if (config.windowState) {
        this.windowState = {
          ...this.windowState,
          ...config.windowState
        };
        
        console.log('Persisted window state loaded');
        return true;
      }
      
      return false;
    } catch (error) {
      console.error('Error loading persisted window state:', error);
      return false;
    }
  }

  /**
   * Utility method for creating delays
   * @param {number} ms - Milliseconds to sleep
   * @private
   */
  sleep(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  /**
   * Cleanup resources and event listeners
   */
  cleanup() {
    // Remove screen event listeners
    screen.removeListener('display-added', this.handleScreenChanges);
    screen.removeListener('display-removed', this.handleScreenChanges);
    screen.removeListener('display-metrics-changed', this.handleScreenChanges);

    // Clear window reference
    this.window = null;
    this.isWallpaperMode = false;
    this.windowState.isWallpaperMode = false;

    console.log('WallpaperWindowManager cleanup completed');
  }

  /**
   * Destroy the window and cleanup
   */
  destroy() {
    if (this.window && !this.window.isDestroyed()) {
      this.window.destroy();
    }
    this.cleanup();
  }
}

module.exports = WallpaperWindowManager;