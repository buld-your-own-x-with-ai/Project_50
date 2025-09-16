const { BrowserWindow, screen } = require('electron');
const path = require('path');
const PlatformAdapterFactory = require('../platforms/PlatformAdapterFactory');
const ConfigurationManager = require('../config/ConfigurationManager');
const ResourceMonitor = require('../utils/ResourceMonitor');

/**
 * WallpaperWindowManager manages the creation and configuration of wallpaper-level windows
 * Handles window lifecycle, screen changes, and wallpaper mode toggling
 * Optimized for fast startup and minimal resource usage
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
    
    // Performance optimization flags
    this.isInitialized = false;
    this.isCreatingWindow = false;
    this.pendingOperations = new Set();
    
    // Configuration options
    this.options = {
      isDev: process.env.NODE_ENV === 'development',
      lazyLoadPlatform: true, // Enable lazy loading by default
      fastStartup: true, // Enable fast startup optimizations
      ...config
    };

    // Lazy initialization - only create platform adapter when needed
    this.platformAdapter = null;
    this._platformAdapterPromise = null;

    // Resource monitoring
    this.resourceMonitor = new ResourceMonitor({
      monitoringInterval: 30000, // 30 seconds
      memoryThreshold: 150 * 1024 * 1024, // 150MB threshold for wallpaper app
      enableAutoCleanup: true
    });

    // Bind and throttle screen change handler for performance
    this.handleScreenChanges = this.throttle(this.handleScreenChanges.bind(this), 100);
    
    // Cache for frequently accessed values
    this._displayCache = null;
    this._displayCacheTime = 0;
    this._displayCacheTTL = 1000; // 1 second cache

    // Event listener cleanup tracking
    this._eventListeners = new Map();
    this._cleanupTasks = new Set();
  }

  /**
   * Get platform adapter with lazy loading
   * @returns {Promise<PlatformAdapter>} Platform adapter instance
   * @private
   */
  async getPlatformAdapter() {
    if (this.platformAdapter) {
      return this.platformAdapter;
    }

    if (!this._platformAdapterPromise) {
      this._platformAdapterPromise = this.createPlatformAdapter();
    }

    return this._platformAdapterPromise;
  }

  /**
   * Create platform adapter with error handling
   * @returns {Promise<PlatformAdapter>} Platform adapter instance
   * @private
   */
  async createPlatformAdapter() {
    try {
      this.platformAdapter = PlatformAdapterFactory.createForCurrentPlatform();
      return this.platformAdapter;
    } catch (error) {
      console.error('Failed to create platform adapter:', error);
      throw error;
    }
  }

  /**
   * Get cached display information to reduce system calls
   * @returns {Object} Primary display bounds
   * @private
   */
  getCachedDisplay() {
    const now = Date.now();
    if (this._displayCache && (now - this._displayCacheTime) < this._displayCacheTTL) {
      return this._displayCache;
    }

    const primaryDisplay = screen.getPrimaryDisplay();
    this._displayCache = primaryDisplay.bounds;
    this._displayCacheTime = now;
    return this._displayCache;
  }

  /**
   * Throttle function to limit frequent calls
   * @param {Function} func - Function to throttle
   * @param {number} limit - Throttle limit in milliseconds
   * @returns {Function} Throttled function
   * @private
   */
  throttle(func, limit) {
    let inThrottle;
    return function() {
      const args = arguments;
      const context = this;
      if (!inThrottle) {
        func.apply(context, args);
        inThrottle = true;
        setTimeout(() => inThrottle = false, limit);
      }
    };
  }

  /**
   * Create wallpaper window with optimized startup performance
   * @returns {Promise<BrowserWindow>} Created window instance
   */
  async createWallpaperWindow() {
    // Prevent concurrent window creation
    if (this.isCreatingWindow) {
      throw new Error('Window creation already in progress');
    }

    this.isCreatingWindow = true;
    const operationId = 'createWindow';
    this.pendingOperations.add(operationId);

    try {
      // Fast startup: Load configuration and display info in parallel
      const [configLoaded, displayBounds] = await Promise.all([
        this.configManager.loadConfig(),
        Promise.resolve(this.getCachedDisplay())
      ]);

      // Load persisted window state asynchronously (non-blocking)
      const stateLoadPromise = this.loadPersistedWindowState();

      const { width, height } = displayBounds;

      // Store initial bounds
      this.windowState.bounds = { x: 0, y: 0, width, height };

      // Create window with optimized configuration for fast startup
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
        show: false, // Keep hidden until ready for smooth startup
        paintWhenInitiallyHidden: false, // Performance optimization
        webPreferences: {
          nodeIntegration: false,
          contextIsolation: true,
          enableRemoteModule: false,
          webSecurity: true,
          preload: path.join(__dirname, '../../public/preload.js'),
          // Performance optimizations
          backgroundThrottling: false, // Prevent throttling in wallpaper mode
          offscreen: false,
          spellcheck: false // Disable spellcheck for performance
        }
      });

      // Set up essential window event handlers first
      this.setupCriticalWindowEventHandlers();

      // Load content and setup remaining handlers in parallel
      const [contentLoaded] = await Promise.all([
        this.loadWindowContent(),
        stateLoadPromise // Wait for state loading to complete
      ]);

      // Setup remaining event handlers after content is loaded
      this.setupOptionalWindowEventHandlers();

      // Apply wallpaper mode if enabled (lazy loading platform adapter)
      if (this.configManager.isWallpaperModeEnabled()) {
        // Don't await - let it happen in background for faster startup
        this.enableWallpaperMode().catch(error => {
          console.error('Failed to enable wallpaper mode during startup:', error);
        });
      }

      // Set up screen change detection
      this.setupScreenChangeDetection();

      // Start resource monitoring
      this.resourceMonitor.startMonitoring();
      this.resourceMonitor.trackEventListeners('screen', screen);
      if (this.window) {
        this.resourceMonitor.trackEventListeners('window', this.window);
      }

      this.isInitialized = true;
      return this.window;
    } catch (error) {
      console.error('Failed to create wallpaper window:', error);
      throw error;
    } finally {
      this.isCreatingWindow = false;
      this.pendingOperations.delete(operationId);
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
   * Set up critical window event handlers for fast startup
   * @private
   */
  setupCriticalWindowEventHandlers() {
    if (!this.window) return;

    // Handle window ready - critical for startup
    this.window.once('ready-to-show', () => {
      this.window.show();
      if (this.isWallpaperMode) {
        // Use requestIdleCallback equivalent for non-critical operations
        setImmediate(() => {
          this.applyWallpaperModeSettings();
        });
      }
    });

    // Handle window closed - critical for cleanup
    this.window.on('closed', () => {
      this.cleanup();
    });
  }

  /**
   * Set up optional window event handlers after startup with cleanup tracking
   * @private
   */
  setupOptionalWindowEventHandlers() {
    if (!this.window) return;

    // Throttled move handler to prevent excessive calls
    const throttledMoveHandler = this.throttle((event) => {
      if (this.isWallpaperMode) {
        event.preventDefault();
        this.updateWindowPosition();
      }
    }, 50);

    // Throttled resize handler to prevent excessive calls
    const throttledResizeHandler = this.throttle((event) => {
      if (this.isWallpaperMode) {
        event.preventDefault();
        const { width, height } = this.windowState.bounds;
        this.window.setSize(width, height);
      }
    }, 50);

    // Focus handler with minimal processing
    const focusHandler = () => {
      if (this.isWallpaperMode) {
        // Use setImmediate for non-blocking blur
        setImmediate(() => {
          if (this.window && !this.window.isDestroyed()) {
            this.window.blur();
          }
        });
      }
    };

    // Add event listeners with cleanup tracking
    this.addEventListenerWithCleanup(this.window, 'move', throttledMoveHandler);
    this.addEventListenerWithCleanup(this.window, 'resize', throttledResizeHandler);
    this.addEventListenerWithCleanup(this.window, 'focus', focusHandler);
  }

  /**
   * Set up screen change detection and handling with cleanup tracking
   * @private
   */
  setupScreenChangeDetection() {
    // Track event listeners for cleanup
    this.addEventListenerWithCleanup(screen, 'display-added', this.handleScreenChanges);
    this.addEventListenerWithCleanup(screen, 'display-removed', this.handleScreenChanges);
    this.addEventListenerWithCleanup(screen, 'display-metrics-changed', this.handleScreenChanges);
  }

  /**
   * Add event listener with automatic cleanup tracking
   * @param {EventEmitter} emitter - Event emitter
   * @param {string} event - Event name
   * @param {Function} listener - Event listener function
   * @private
   */
  addEventListenerWithCleanup(emitter, event, listener) {
    emitter.on(event, listener);
    
    // Track for cleanup
    const cleanupKey = `${emitter.constructor.name}_${event}`;
    if (!this._eventListeners.has(cleanupKey)) {
      this._eventListeners.set(cleanupKey, []);
    }
    this._eventListeners.get(cleanupKey).push({ emitter, event, listener });
  }

  /**
   * Handle screen resolution and display changes with performance optimization
   * @private
   */
  handleScreenChanges() {
    if (!this.window || this.window.isDestroyed() || !this.isInitialized) return;

    // Invalidate display cache
    this._displayCache = null;

    try {
      const { width, height } = this.getCachedDisplay();

      // Only update if dimensions actually changed
      const currentBounds = this.windowState.bounds;
      if (currentBounds && currentBounds.width === width && currentBounds.height === height) {
        return; // No change needed
      }

      // Update window state
      this.windowState.bounds = { x: 0, y: 0, width, height };

      // Batch window updates for better performance
      this.window.setBounds({ x: 0, y: 0, width, height });

      console.log(`Screen changed: Updated window to ${width}x${height}`);
    } catch (error) {
      console.error('Error handling screen changes:', error);
    }
  }

  /**
   * Update window position with performance optimization
   */
  updateWindowPosition() {
    if (!this.window || this.window.isDestroyed() || !this.isInitialized) return;

    try {
      const { width, height } = this.getCachedDisplay();
      
      // Only update if position/size actually changed
      const currentBounds = this.window.getBounds();
      if (currentBounds.x === 0 && currentBounds.y === 0 && 
          currentBounds.width === width && currentBounds.height === height) {
        return; // Already in correct position
      }
      
      this.window.setBounds({ x: 0, y: 0, width, height });
      this.windowState.bounds = { x: 0, y: 0, width, height };
    } catch (error) {
      console.error('Error updating window position:', error);
    }
  }

  /**
   * Enable wallpaper mode with optimized performance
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

    const operationId = 'enableWallpaper';
    if (this.pendingOperations.has(operationId)) {
      console.log('Wallpaper mode enable already in progress');
      return false;
    }

    this.pendingOperations.add(operationId);
    const { duration = 300, animate = true } = options;

    try {
      // Get platform adapter with lazy loading
      const platformAdapter = await this.getPlatformAdapter();

      // Batch state operations for better performance
      const [stateStored] = await Promise.all([
        this.saveWindowState(),
        // Pre-update configuration in parallel
        this.configManager.updateSettings({ enabled: true })
      ]);

      // Start smooth transition if requested
      if (animate && this.options.fastStartup !== true) {
        await this.performSmoothTransition('enable', duration);
      }

      // Apply platform-specific settings in parallel where possible
      await Promise.all([
        platformAdapter.setWallpaperLevel(this.window),
        platformAdapter.configureTaskbarBehavior(this.window),
        platformAdapter.handleDesktopIntegration(this.window)
      ]);

      // Apply wallpaper mode settings
      this.applyWallpaperModeSettings();

      // Update state
      this.isWallpaperMode = true;
      this.windowState.isWallpaperMode = true;

      // Persist state asynchronously (non-blocking)
      this.persistWindowState().catch(error => {
        console.error('Failed to persist window state:', error);
      });

      console.log('Wallpaper mode enabled successfully');
      return true;
    } catch (error) {
      console.error('Failed to enable wallpaper mode:', error);
      // Restore previous state on error
      await this.restoreWindowState();
      return false;
    } finally {
      this.pendingOperations.delete(operationId);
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
   * Cleanup resources and event listeners with automatic resource management
   */
  cleanup() {
    console.log('Starting WallpaperWindowManager cleanup...');

    // Stop resource monitoring
    if (this.resourceMonitor) {
      this.resourceMonitor.stopMonitoring();
      console.log('Resource monitoring stopped');
    }

    // Clean up all tracked event listeners
    this._eventListeners.forEach((listeners, key) => {
      listeners.forEach(({ emitter, event, listener }) => {
        try {
          emitter.removeListener(event, listener);
        } catch (error) {
          console.error(`Error removing listener for ${key}:`, error);
        }
      });
    });
    this._eventListeners.clear();

    // Execute cleanup tasks
    this._cleanupTasks.forEach(task => {
      try {
        task();
      } catch (error) {
        console.error('Error executing cleanup task:', error);
      }
    });
    this._cleanupTasks.clear();

    // Clear platform adapter cache to free memory
    if (this.platformAdapter) {
      PlatformAdapterFactory.clearCache();
    }

    // Clear caches
    this._displayCache = null;
    this._platformAdapterPromise = null;

    // Clear window reference
    this.window = null;
    this.isWallpaperMode = false;
    this.windowState.isWallpaperMode = false;

    // Final resource cleanup
    if (this.resourceMonitor) {
      this.resourceMonitor.cleanup();
      this.resourceMonitor = null;
    }

    // Force garbage collection if available
    if (global.gc) {
      try {
        global.gc();
        console.log('Forced garbage collection during cleanup');
      } catch (error) {
        console.error('Failed to force garbage collection:', error);
      }
    }

    console.log('WallpaperWindowManager cleanup completed');
  }

  /**
   * Add a cleanup task to be executed during cleanup
   * @param {Function} task - Cleanup task function
   */
  addCleanupTask(task) {
    if (typeof task === 'function') {
      this._cleanupTasks.add(task);
    }
  }

  /**
   * Get current resource usage information
   * @returns {Object} Resource usage data
   */
  getResourceUsage() {
    if (!this.resourceMonitor) {
      return null;
    }

    return this.resourceMonitor.getCurrentUsage();
  }

  /**
   * Get resource monitoring report
   * @returns {string} Formatted resource report
   */
  getResourceReport() {
    if (!this.resourceMonitor) {
      return 'Resource monitoring not available';
    }

    return this.resourceMonitor.generateReport();
  }

  /**
   * Get resource warnings
   * @returns {Array} Array of resource warnings
   */
  getResourceWarnings() {
    if (!this.resourceMonitor) {
      return [];
    }

    return this.resourceMonitor.getWarnings();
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