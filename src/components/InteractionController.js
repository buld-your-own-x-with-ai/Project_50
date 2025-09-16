const { screen, globalShortcut } = require('electron');

/**
 * InteractionController manages user input and interaction behavior for wallpaper windows
 * Handles click-through detection, desktop shortcut protection, and input event management
 */
class InteractionController {
  constructor(window) {
    if (!window) {
      throw new Error('Window instance is required');
    }

    this.window = window;
    this.isInteractive = true;
    this.clickThroughEnabled = false;
    this.desktopProtectionEnabled = true;
    this.inputEventHandlers = new Map();
    this.mousePosition = { x: 0, y: 0 };
    this.lastClickTime = 0;
    this.clickThreshold = 200; // ms for double-click detection
    
    // Desktop shortcut detection settings
    this.desktopIconRegions = [];
    this.taskbarRegion = null;
    this.systemUIRegions = [];
    
    // Bind methods
    this.handleMouseMove = this.handleMouseMove.bind(this);
    this.handleMouseClick = this.handleMouseClick.bind(this);
    this.handleKeyPress = this.handleKeyPress.bind(this);
    this.updateDesktopRegions = this.updateDesktopRegions.bind(this);
    
    // Initialize
    this.initialize();
  }

  /**
   * Initialize the interaction controller
   * @private
   */
  initialize() {
    try {
      // Set up initial interaction state
      this.setupInputEventHandlers();
      
      // Initialize desktop region detection
      this.updateDesktopRegions();
      
      // Set up screen change detection for region updates
      screen.on('display-metrics-changed', this.updateDesktopRegions);
      
      console.log('InteractionController initialized successfully');
    } catch (error) {
      console.error('Failed to initialize InteractionController:', error);
      throw error;
    }
  }

  /**
   * Enable window interactions
   * Allows the window to receive and respond to user input events
   * @returns {boolean} Success status
   */
  enableInteractions() {
    if (!this.window || this.window.isDestroyed()) {
      console.error('Cannot enable interactions: window not available');
      return false;
    }

    try {
      // Enable mouse events
      this.window.setIgnoreMouseEvents(false);
      
      // Set up input event listeners
      this.attachInputEventListeners();
      
      // Update state
      this.isInteractive = true;
      
      console.log('Window interactions enabled');
      return true;
    } catch (error) {
      console.error('Failed to enable interactions:', error);
      return false;
    }
  }

  /**
   * Disable window interactions
   * Prevents the window from receiving user input events
   * @returns {boolean} Success status
   */
  disableInteractions() {
    if (!this.window || this.window.isDestroyed()) {
      console.error('Cannot disable interactions: window not available');
      return false;
    }

    try {
      // Disable mouse events
      this.window.setIgnoreMouseEvents(true);
      
      // Remove input event listeners
      this.detachInputEventListeners();
      
      // Update state
      this.isInteractive = false;
      
      console.log('Window interactions disabled');
      return true;
    } catch (error) {
      console.error('Failed to disable interactions:', error);
      return false;
    }
  }

  /**
   * Enable or disable click-through behavior
   * @param {boolean} enabled - Whether to enable click-through
   * @param {Object} options - Click-through options
   * @param {boolean} options.forward - Whether to forward clicks to desktop
   * @param {Array} options.excludeRegions - Regions to exclude from click-through
   * @returns {boolean} Success status
   */
  handleClickThrough(enabled, options = {}) {
    if (!this.window || this.window.isDestroyed()) {
      console.error('Cannot handle click-through: window not available');
      return false;
    }

    const { forward = true, excludeRegions = [] } = options;

    try {
      if (enabled) {
        // Enable selective click-through
        this.clickThroughEnabled = true;
        
        // Set up click detection with forwarding
        this.window.setIgnoreMouseEvents(true, { forward });
        
        // Set up selective interaction regions
        if (excludeRegions.length > 0) {
          this.setupSelectiveClickThrough(excludeRegions);
        }
        
        console.log('Click-through enabled with forwarding:', forward);
      } else {
        // Disable click-through
        this.clickThroughEnabled = false;
        this.window.setIgnoreMouseEvents(false);
        
        console.log('Click-through disabled');
      }
      
      return true;
    } catch (error) {
      console.error('Failed to handle click-through:', error);
      return false;
    }
  }

  /**
   * Set up selective click-through for specific regions
   * @param {Array} excludeRegions - Regions where clicks should not pass through
   * @private
   */
  setupSelectiveClickThrough(excludeRegions) {
    // Store exclude regions for click detection
    this.excludeRegions = excludeRegions;
    
    // Set up mouse event monitoring for selective behavior
    this.window.webContents.on('before-input-event', (event, input) => {
      if (input.type === 'mouseDown') {
        const { x, y } = this.mousePosition;
        
        // Check if click is in an excluded region
        const inExcludedRegion = this.excludeRegions.some(region => 
          this.isPointInRegion({ x, y }, region)
        );
        
        if (inExcludedRegion) {
          // Allow interaction in this region
          this.window.setIgnoreMouseEvents(false);
          
          // Re-enable click-through after a short delay
          setTimeout(() => {
            if (this.clickThroughEnabled && !this.window.isDestroyed()) {
              this.window.setIgnoreMouseEvents(true, { forward: true });
            }
          }, 100);
        }
      }
    });
  }

  /**
   * Manage input events and their handlers
   * @param {string} eventType - Type of input event ('mouse', 'keyboard', 'touch')
   * @param {boolean} enabled - Whether to enable or disable the event type
   * @returns {boolean} Success status
   */
  manageInputEvents(eventType, enabled) {
    try {
      if (enabled) {
        this.enableInputEventType(eventType);
      } else {
        this.disableInputEventType(eventType);
      }
      
      console.log(`Input event type '${eventType}' ${enabled ? 'enabled' : 'disabled'}`);
      return true;
    } catch (error) {
      console.error(`Failed to manage input event type '${eventType}':`, error);
      return false;
    }
  }

  /**
   * Detect if a click is intended for desktop shortcuts
   * @param {Object} clickPosition - Click coordinates {x, y}
   * @returns {boolean} True if click is intended for desktop shortcut
   */
  isDesktopShortcutClick(clickPosition) {
    const { x, y } = clickPosition;
    
    // Check if click is in desktop icon regions
    const inDesktopIcon = this.desktopIconRegions.some(region => 
      this.isPointInRegion({ x, y }, region)
    );
    
    if (inDesktopIcon) {
      console.log('Click detected in desktop icon region:', { x, y });
      return true;
    }
    
    // Check if click is in taskbar region
    if (this.taskbarRegion && this.isPointInRegion({ x, y }, this.taskbarRegion)) {
      console.log('Click detected in taskbar region:', { x, y });
      return true;
    }
    
    // Check if click is in system UI regions
    const inSystemUI = this.systemUIRegions.some(region => 
      this.isPointInRegion({ x, y }, region)
    );
    
    if (inSystemUI) {
      console.log('Click detected in system UI region:', { x, y });
      return true;
    }
    
    return false;
  }

  /**
   * Check if a point is within a given region
   * @param {Object} point - Point coordinates {x, y}
   * @param {Object} region - Region bounds {x, y, width, height}
   * @returns {boolean} True if point is in region
   * @private
   */
  isPointInRegion(point, region) {
    return point.x >= region.x && 
           point.x <= region.x + region.width &&
           point.y >= region.y && 
           point.y <= region.y + region.height;
  }

  /**
   * Update desktop regions for shortcut detection
   * @private
   */
  updateDesktopRegions() {
    try {
      const primaryDisplay = screen.getPrimaryDisplay();
      const { width, height } = primaryDisplay.bounds;
      
      // Update taskbar region based on platform
      this.updateTaskbarRegion(width, height);
      
      // Update desktop icon regions (estimated based on common layouts)
      this.updateDesktopIconRegions(width, height);
      
      // Update system UI regions
      this.updateSystemUIRegions(width, height);
      
      console.log('Desktop regions updated for shortcut detection');
    } catch (error) {
      console.error('Failed to update desktop regions:', error);
    }
  }

  /**
   * Update taskbar region based on platform
   * @param {number} screenWidth - Screen width
   * @param {number} screenHeight - Screen height
   * @private
   */
  updateTaskbarRegion(screenWidth, screenHeight) {
    const taskbarHeight = 40; // Approximate taskbar height
    
    if (process.platform === 'win32') {
      // Windows taskbar at bottom
      this.taskbarRegion = {
        x: 0,
        y: screenHeight - taskbarHeight,
        width: screenWidth,
        height: taskbarHeight
      };
    } else if (process.platform === 'darwin') {
      // macOS dock at bottom (variable height)
      const dockHeight = 60;
      this.taskbarRegion = {
        x: 0,
        y: screenHeight - dockHeight,
        width: screenWidth,
        height: dockHeight
      };
    } else {
      // Linux - varies by desktop environment, assume bottom panel
      this.taskbarRegion = {
        x: 0,
        y: screenHeight - taskbarHeight,
        width: screenWidth,
        height: taskbarHeight
      };
    }
  }

  /**
   * Update desktop icon regions (estimated)
   * @param {number} screenWidth - Screen width
   * @param {number} screenHeight - Screen height
   * @private
   */
  updateDesktopIconRegions(screenWidth, screenHeight) {
    this.desktopIconRegions = [];
    
    const iconSize = 80; // Approximate icon size including text
    const iconSpacing = 20;
    const leftMargin = 20;
    const topMargin = 20;
    
    // Create grid of potential desktop icon positions
    // Most desktop icons are arranged in a grid on the left side
    const iconsPerColumn = Math.floor((screenHeight - topMargin * 2) / (iconSize + iconSpacing));
    const maxColumns = 3; // Most desktops don't have more than 3 columns of icons
    
    for (let col = 0; col < maxColumns; col++) {
      for (let row = 0; row < iconsPerColumn; row++) {
        const x = leftMargin + col * (iconSize + iconSpacing);
        const y = topMargin + row * (iconSize + iconSpacing);
        
        // Don't add regions that would overlap with taskbar
        if (this.taskbarRegion && y + iconSize > this.taskbarRegion.y) {
          break;
        }
        
        this.desktopIconRegions.push({
          x,
          y,
          width: iconSize,
          height: iconSize
        });
      }
    }
  }

  /**
   * Update system UI regions
   * @param {number} screenWidth - Screen width
   * @param {number} screenHeight - Screen height
   * @private
   */
  updateSystemUIRegions(screenWidth, screenHeight) {
    this.systemUIRegions = [];
    
    if (process.platform === 'win32') {
      // Windows system tray area
      this.systemUIRegions.push({
        x: screenWidth - 200,
        y: screenHeight - 40,
        width: 200,
        height: 40
      });
      
      // Start button area
      this.systemUIRegions.push({
        x: 0,
        y: screenHeight - 40,
        width: 100,
        height: 40
      });
    } else if (process.platform === 'darwin') {
      // macOS menu bar
      this.systemUIRegions.push({
        x: 0,
        y: 0,
        width: screenWidth,
        height: 25
      });
    }
  }

  /**
   * Set up input event handlers
   * @private
   */
  setupInputEventHandlers() {
    if (!this.window || this.window.isDestroyed()) return;
    
    // Set up web contents event handlers
    this.window.webContents.on('before-input-event', this.handleInputEvent.bind(this));
  }

  /**
   * Handle input events and apply desktop protection logic
   * @param {Event} event - Input event
   * @param {Object} input - Input details
   * @private
   */
  handleInputEvent(event, input) {
    try {
      if (input.type === 'mouseDown') {
        this.handleMouseClick(input);
      } else if (input.type === 'mouseMove') {
        this.handleMouseMove(input);
      } else if (input.type === 'keyDown') {
        this.handleKeyPress(input);
      }
    } catch (error) {
      console.error('Error handling input event:', error);
    }
  }

  /**
   * Handle mouse movement events
   * @param {Object} input - Mouse input details
   * @private
   */
  handleMouseMove(input) {
    // Update mouse position for click detection
    if (input.x !== undefined && input.y !== undefined) {
      this.mousePosition = { x: input.x, y: input.y };
    }
  }

  /**
   * Handle mouse click events with desktop protection
   * @param {Object} input - Mouse input details
   * @private
   */
  handleMouseClick(input) {
    const currentTime = Date.now();
    const clickPosition = { x: input.x || this.mousePosition.x, y: input.y || this.mousePosition.y };
    
    // Check if this is a desktop shortcut click
    if (this.desktopProtectionEnabled && this.isDesktopShortcutClick(clickPosition)) {
      console.log('Desktop shortcut click detected, enabling click-through');
      
      // Temporarily enable click-through to allow desktop interaction
      this.window.setIgnoreMouseEvents(true, { forward: true });
      
      // Re-enable interactions after a short delay
      setTimeout(() => {
        if (this.isInteractive && this.window && !this.window.isDestroyed()) {
          this.window.setIgnoreMouseEvents(false);
        }
      }, 100);
      
      return;
    }
    
    // Handle double-click detection
    if (currentTime - this.lastClickTime < this.clickThreshold) {
      console.log('Double-click detected at:', clickPosition);
      // Handle double-click logic if needed
    }
    
    this.lastClickTime = currentTime;
    
    // Log interaction for debugging
    console.log('Window interaction at:', clickPosition);
  }

  /**
   * Handle keyboard events
   * @param {Object} input - Keyboard input details
   * @private
   */
  handleKeyPress(input) {
    // Handle keyboard shortcuts or special keys if needed
    console.log('Key press detected:', input.key);
  }

  /**
   * Attach input event listeners
   * @private
   */
  attachInputEventListeners() {
    if (!this.window || this.window.isDestroyed()) return;
    
    // Attach mouse and keyboard event listeners
    this.setupInputEventHandlers();
  }

  /**
   * Detach input event listeners
   * @private
   */
  detachInputEventListeners() {
    if (!this.window || this.window.isDestroyed()) return;
    
    // Remove event listeners
    this.window.webContents.removeAllListeners('before-input-event');
  }

  /**
   * Enable specific input event type
   * @param {string} eventType - Event type to enable
   * @private
   */
  enableInputEventType(eventType) {
    switch (eventType) {
      case 'mouse':
        this.window.setIgnoreMouseEvents(false);
        break;
      case 'keyboard':
        // Keyboard events are handled through web contents
        break;
      case 'touch':
        // Touch events would be handled similarly to mouse
        break;
      default:
        throw new Error(`Unknown input event type: ${eventType}`);
    }
  }

  /**
   * Disable specific input event type
   * @param {string} eventType - Event type to disable
   * @private
   */
  disableInputEventType(eventType) {
    switch (eventType) {
      case 'mouse':
        this.window.setIgnoreMouseEvents(true);
        break;
      case 'keyboard':
        // Would need to implement keyboard event filtering
        break;
      case 'touch':
        // Would need to implement touch event filtering
        break;
      default:
        throw new Error(`Unknown input event type: ${eventType}`);
    }
  }

  /**
   * Get current interaction state
   * @returns {Object} Current interaction state
   */
  getInteractionState() {
    return {
      isInteractive: this.isInteractive,
      clickThroughEnabled: this.clickThroughEnabled,
      desktopProtectionEnabled: this.desktopProtectionEnabled,
      mousePosition: { ...this.mousePosition },
      desktopRegions: {
        icons: this.desktopIconRegions.length,
        taskbar: this.taskbarRegion ? 1 : 0,
        systemUI: this.systemUIRegions.length
      }
    };
  }

  /**
   * Enable or disable desktop shortcut protection
   * @param {boolean} enabled - Whether to enable desktop protection
   */
  setDesktopProtection(enabled) {
    this.desktopProtectionEnabled = enabled;
    console.log(`Desktop shortcut protection ${enabled ? 'enabled' : 'disabled'}`);
  }

  /**
   * Cleanup resources and event listeners
   */
  cleanup() {
    try {
      // Remove screen event listeners
      screen.removeListener('display-metrics-changed', this.updateDesktopRegions);
      
      // Detach input event listeners
      this.detachInputEventListeners();
      
      // Clear references
      this.window = null;
      this.inputEventHandlers.clear();
      this.desktopIconRegions = [];
      this.systemUIRegions = [];
      this.taskbarRegion = null;
      
      console.log('InteractionController cleanup completed');
    } catch (error) {
      console.error('Error during InteractionController cleanup:', error);
    }
  }
}

module.exports = InteractionController;