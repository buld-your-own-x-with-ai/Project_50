/**
 * Mock Desktop Environment for automated testing
 * Simulates desktop icons, taskbar, and system UI elements for testing wallpaper functionality
 */

class MockDesktopEnvironment {
  constructor(options = {}) {
    this.screenWidth = options.screenWidth || 1920;
    this.screenHeight = options.screenHeight || 1080;
    this.platform = options.platform || process.platform;
    
    // Initialize desktop elements
    this.desktopIcons = [];
    this.taskbar = null;
    this.systemTray = null;
    this.menuBar = null;
    this.dock = null;
    
    this.setupDesktopEnvironment();
  }

  /**
   * Set up the mock desktop environment based on platform
   * @private
   */
  setupDesktopEnvironment() {
    this.createDesktopIcons();
    this.createTaskbar();
    this.createSystemUI();
  }

  /**
   * Create mock desktop icons in a typical grid layout
   * @private
   */
  createDesktopIcons() {
    const iconSize = 80;
    const iconSpacing = 20;
    const leftMargin = 20;
    const topMargin = 20;
    
    const iconsPerColumn = Math.floor((this.screenHeight - topMargin * 2 - 100) / (iconSize + iconSpacing));
    const maxColumns = 3;
    
    const commonIcons = [
      'My Computer', 'Recycle Bin', 'Documents', 'Downloads', 
      'Pictures', 'Music', 'Videos', 'Desktop'
    ];
    
    let iconIndex = 0;
    
    for (let col = 0; col < maxColumns && iconIndex < commonIcons.length; col++) {
      for (let row = 0; row < iconsPerColumn && iconIndex < commonIcons.length; row++) {
        const x = leftMargin + col * (iconSize + iconSpacing);
        const y = topMargin + row * (iconSize + iconSpacing);
        
        this.desktopIcons.push({
          id: `icon-${iconIndex}`,
          name: commonIcons[iconIndex],
          x,
          y,
          width: iconSize,
          height: iconSize,
          type: 'desktop-icon'
        });
        
        iconIndex++;
      }
    }
  }

  /**
   * Create platform-specific taskbar/dock
   * @private
   */
  createTaskbar() {
    if (this.platform === 'win32') {
      // Windows taskbar at bottom
      this.taskbar = {
        id: 'taskbar',
        x: 0,
        y: this.screenHeight - 40,
        width: this.screenWidth,
        height: 40,
        type: 'taskbar',
        elements: [
          { id: 'start-button', x: 0, y: this.screenHeight - 40, width: 100, height: 40 },
          { id: 'task-list', x: 100, y: this.screenHeight - 40, width: this.screenWidth - 300, height: 40 },
          { id: 'system-tray', x: this.screenWidth - 200, y: this.screenHeight - 40, width: 200, height: 40 }
        ]
      };
    } else if (this.platform === 'darwin') {
      // macOS dock at bottom (can be on sides too, but bottom is most common)
      const dockHeight = 60;
      this.dock = {
        id: 'dock',
        x: 0,
        y: this.screenHeight - dockHeight,
        width: this.screenWidth,
        height: dockHeight,
        type: 'dock',
        elements: []
      };
      
      // macOS menu bar at top
      this.menuBar = {
        id: 'menu-bar',
        x: 0,
        y: 0,
        width: this.screenWidth,
        height: 25,
        type: 'menu-bar'
      };
    } else {
      // Linux - varies by desktop environment, assume bottom panel
      this.taskbar = {
        id: 'panel',
        x: 0,
        y: this.screenHeight - 40,
        width: this.screenWidth,
        height: 40,
        type: 'panel'
      };
    }
  }

  /**
   * Create system UI elements
   * @private
   */
  createSystemUI() {
    if (this.platform === 'win32') {
      this.systemTray = {
        id: 'system-tray',
        x: this.screenWidth - 200,
        y: this.screenHeight - 40,
        width: 200,
        height: 40,
        type: 'system-tray'
      };
    }
  }

  /**
   * Check if a point is within any desktop icon
   * @param {Object} point - Point coordinates {x, y}
   * @returns {Object|null} Desktop icon if found, null otherwise
   */
  getDesktopIconAt(point) {
    return this.desktopIcons.find(icon => 
      this.isPointInRegion(point, icon)
    ) || null;
  }

  /**
   * Check if a point is within the taskbar/dock
   * @param {Object} point - Point coordinates {x, y}
   * @returns {boolean} True if point is in taskbar/dock
   */
  isPointInTaskbar(point) {
    if (this.taskbar && this.isPointInRegion(point, this.taskbar)) {
      return true;
    }
    if (this.dock && this.isPointInRegion(point, this.dock)) {
      return true;
    }
    return false;
  }

  /**
   * Check if a point is within any system UI element
   * @param {Object} point - Point coordinates {x, y}
   * @returns {boolean} True if point is in system UI
   */
  isPointInSystemUI(point) {
    if (this.systemTray && this.isPointInRegion(point, this.systemTray)) {
      return true;
    }
    if (this.menuBar && this.isPointInRegion(point, this.menuBar)) {
      return true;
    }
    return false;
  }

  /**
   * Check if a point should be considered a desktop interaction
   * @param {Object} point - Point coordinates {x, y}
   * @returns {Object} Interaction info {isDesktop, element, type}
   */
  analyzeClick(point) {
    // Check desktop icons first
    const desktopIcon = this.getDesktopIconAt(point);
    if (desktopIcon) {
      return {
        isDesktop: true,
        element: desktopIcon,
        type: 'desktop-icon',
        shouldPassThrough: true
      };
    }

    // Check taskbar/dock
    if (this.isPointInTaskbar(point)) {
      return {
        isDesktop: true,
        element: this.taskbar || this.dock,
        type: 'taskbar',
        shouldPassThrough: true
      };
    }

    // Check system UI
    if (this.isPointInSystemUI(point)) {
      return {
        isDesktop: true,
        element: this.systemTray || this.menuBar,
        type: 'system-ui',
        shouldPassThrough: true
      };
    }

    // Not a desktop element - application can handle
    return {
      isDesktop: false,
      element: null,
      type: 'application',
      shouldPassThrough: false
    };
  }

  /**
   * Get all desktop regions that should be protected from wallpaper interaction
   * @returns {Array} Array of protected regions
   */
  getProtectedRegions() {
    const regions = [...this.desktopIcons];
    
    if (this.taskbar) regions.push(this.taskbar);
    if (this.dock) regions.push(this.dock);
    if (this.systemTray) regions.push(this.systemTray);
    if (this.menuBar) regions.push(this.menuBar);
    
    return regions;
  }

  /**
   * Simulate screen resolution change
   * @param {number} newWidth - New screen width
   * @param {number} newHeight - New screen height
   */
  changeResolution(newWidth, newHeight) {
    const oldWidth = this.screenWidth;
    const oldHeight = this.screenHeight;
    
    this.screenWidth = newWidth;
    this.screenHeight = newHeight;
    
    // Recalculate desktop elements
    this.desktopIcons = [];
    this.taskbar = null;
    this.systemTray = null;
    this.menuBar = null;
    this.dock = null;
    
    this.setupDesktopEnvironment();
    
    return {
      oldResolution: { width: oldWidth, height: oldHeight },
      newResolution: { width: newWidth, height: newHeight },
      affectedElements: this.getProtectedRegions().length
    };
  }

  /**
   * Add a custom desktop icon
   * @param {Object} icon - Icon definition {name, x, y, width, height}
   */
  addDesktopIcon(icon) {
    const newIcon = {
      id: `custom-icon-${Date.now()}`,
      type: 'desktop-icon',
      ...icon
    };
    
    this.desktopIcons.push(newIcon);
    return newIcon;
  }

  /**
   * Remove a desktop icon by ID
   * @param {string} iconId - Icon ID to remove
   * @returns {boolean} True if icon was removed
   */
  removeDesktopIcon(iconId) {
    const initialLength = this.desktopIcons.length;
    this.desktopIcons = this.desktopIcons.filter(icon => icon.id !== iconId);
    return this.desktopIcons.length < initialLength;
  }

  /**
   * Simulate multiple monitor setup
   * @param {Array} displays - Array of display configurations
   */
  setupMultipleMonitors(displays) {
    this.displays = displays.map((display, index) => ({
      id: `display-${index}`,
      primary: index === 0,
      ...display
    }));
    
    // Use primary display for desktop environment
    const primaryDisplay = this.displays.find(d => d.primary) || this.displays[0];
    if (primaryDisplay) {
      this.changeResolution(primaryDisplay.width, primaryDisplay.height);
    }
    
    return this.displays;
  }

  /**
   * Get current desktop environment state
   * @returns {Object} Current state information
   */
  getState() {
    return {
      platform: this.platform,
      resolution: { width: this.screenWidth, height: this.screenHeight },
      desktopIcons: this.desktopIcons.length,
      taskbar: !!this.taskbar,
      dock: !!this.dock,
      menuBar: !!this.menuBar,
      systemTray: !!this.systemTray,
      protectedRegions: this.getProtectedRegions().length
    };
  }

  /**
   * Generate test click positions for various scenarios
   * @returns {Object} Test positions for different scenarios
   */
  generateTestPositions() {
    const positions = {
      desktopIcons: [],
      taskbar: [],
      systemUI: [],
      freeSpace: []
    };

    // Desktop icon positions
    this.desktopIcons.forEach(icon => {
      positions.desktopIcons.push({
        x: icon.x + icon.width / 2,
        y: icon.y + icon.height / 2,
        description: `Center of ${icon.name}`
      });
    });

    // Taskbar positions
    if (this.taskbar) {
      positions.taskbar.push({
        x: this.taskbar.x + 50,
        y: this.taskbar.y + this.taskbar.height / 2,
        description: 'Start button area'
      });
      
      positions.taskbar.push({
        x: this.taskbar.x + this.taskbar.width - 100,
        y: this.taskbar.y + this.taskbar.height / 2,
        description: 'System tray area'
      });
    }

    // System UI positions
    if (this.menuBar) {
      positions.systemUI.push({
        x: this.menuBar.width / 2,
        y: this.menuBar.height / 2,
        description: 'Menu bar center'
      });
    }

    // Free space positions (areas where wallpaper can be interactive)
    positions.freeSpace.push({
      x: this.screenWidth / 2,
      y: this.screenHeight / 2,
      description: 'Screen center'
    });
    
    positions.freeSpace.push({
      x: this.screenWidth - 200,
      y: 200,
      description: 'Top right area'
    });

    return positions;
  }

  /**
   * Utility method to check if point is in region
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
   * Clean up resources
   */
  cleanup() {
    this.desktopIcons = [];
    this.taskbar = null;
    this.systemTray = null;
    this.menuBar = null;
    this.dock = null;
    this.displays = null;
  }
}

module.exports = MockDesktopEnvironment;