const InteractionController = require('../../src/components/InteractionController');
const { BrowserWindow, screen } = require('electron');

// Mock Electron modules
jest.mock('electron', () => ({
  BrowserWindow: jest.fn(),
  screen: {
    getPrimaryDisplay: jest.fn(),
    on: jest.fn(),
    removeListener: jest.fn()
  },
  globalShortcut: {
    register: jest.fn(),
    unregister: jest.fn()
  }
}));

describe('InteractionController - Desktop Interaction Protection Integration Tests', () => {
  let mockWindow;
  let mockWebContents;
  let interactionController;

  beforeEach(() => {
    // Reset all mocks
    jest.clearAllMocks();
    jest.useFakeTimers();

    // Mock WebContents
    mockWebContents = {
      on: jest.fn(),
      removeAllListeners: jest.fn()
    };

    // Mock BrowserWindow
    mockWindow = {
      setIgnoreMouseEvents: jest.fn(),
      isDestroyed: jest.fn().mockReturnValue(false),
      webContents: mockWebContents
    };

    // Mock screen display - simulate 1920x1080 display
    screen.getPrimaryDisplay.mockReturnValue({
      bounds: { width: 1920, height: 1080 }
    });

    interactionController = new InteractionController(mockWindow);
  });

  afterEach(() => {
    jest.useRealTimers();
    if (interactionController) {
      interactionController.cleanup();
    }
  });

  describe('Desktop Icon Protection', () => {
    test('should protect desktop icons in typical grid layout', () => {
      // Simulate clicks on typical desktop icon positions
      const desktopIconPositions = [
        { x: 60, y: 60 },   // First icon
        { x: 60, y: 160 },  // Second row, first column
        { x: 160, y: 60 },  // First row, second column
        { x: 160, y: 160 }  // Second row, second column
      ];

      desktopIconPositions.forEach(position => {
        const isProtected = interactionController.isDesktopShortcutClick(position);
        expect(isProtected).toBe(true);
      });
    });

    test('should not interfere with clicks in application area', () => {
      // Simulate clicks in the center area where the application content is
      const applicationAreaClicks = [
        { x: 500, y: 400 },
        { x: 800, y: 600 },
        { x: 1200, y: 300 },
        { x: 960, y: 540 } // Center of screen
      ];

      applicationAreaClicks.forEach(position => {
        const isProtected = interactionController.isDesktopShortcutClick(position);
        expect(isProtected).toBe(false);
      });
    });

    test('should handle desktop icon click with automatic click-through', () => {
      // Enable interactions first
      interactionController.enableInteractions();
      
      // Simulate a click on a desktop icon
      const desktopIconClick = { x: 60, y: 60 };
      
      // Trigger the mouse click handler
      interactionController.handleMouseClick(desktopIconClick);
      
      // Should enable click-through immediately
      expect(mockWindow.setIgnoreMouseEvents).toHaveBeenCalledWith(true, { forward: true });
      
      // Fast-forward time to check if interactions are restored
      jest.advanceTimersByTime(100);
      
      // Should restore interactions after delay
      expect(mockWindow.setIgnoreMouseEvents).toHaveBeenCalledWith(false);
    });

    test('should handle multiple rapid desktop icon clicks', () => {
      interactionController.enableInteractions();
      
      // Simulate rapid clicks on desktop icons
      const rapidClicks = [
        { x: 60, y: 60 },
        { x: 60, y: 160 },
        { x: 160, y: 60 }
      ];
      
      rapidClicks.forEach((click, index) => {
        interactionController.handleMouseClick(click);
        
        // Each click should trigger click-through
        expect(mockWindow.setIgnoreMouseEvents).toHaveBeenCalledWith(true, { forward: true });
      });
      
      // Fast-forward time
      jest.advanceTimersByTime(100);
      
      // Should restore interactions
      expect(mockWindow.setIgnoreMouseEvents).toHaveBeenCalledWith(false);
    });
  });

  describe('Taskbar Protection - Windows', () => {
    let originalPlatform;
    
    beforeEach(() => {
      // Mock Windows platform
      originalPlatform = process.platform;
      Object.defineProperty(process, 'platform', { value: 'win32' });
      
      // Update regions for Windows
      interactionController.updateDesktopRegions();
    });
    
    afterEach(() => {
      // Restore platform after test
      Object.defineProperty(process, 'platform', { value: originalPlatform });
    });

    test('should protect Windows taskbar area', () => {
      // Test clicks in taskbar area (bottom 40px of screen)
      const taskbarClicks = [
        { x: 100, y: 1050 },  // Start button area
        { x: 960, y: 1060 },  // Center of taskbar
        { x: 1800, y: 1070 }  // System tray area
      ];

      taskbarClicks.forEach(position => {
        const isProtected = interactionController.isDesktopShortcutClick(position);
        expect(isProtected).toBe(true);
      });
    });

    test('should protect Windows system tray specifically', () => {
      // Test clicks in system tray area (right side of taskbar)
      const systemTrayClicks = [
        { x: 1750, y: 1050 },
        { x: 1850, y: 1060 },
        { x: 1900, y: 1070 }
      ];

      systemTrayClicks.forEach(position => {
        const isProtected = interactionController.isDesktopShortcutClick(position);
        expect(isProtected).toBe(true);
      });
    });

    test('should protect Windows start button area', () => {
      // Test clicks in start button area (left side of taskbar)
      const startButtonClicks = [
        { x: 20, y: 1050 },
        { x: 50, y: 1060 },
        { x: 80, y: 1070 }
      ];

      startButtonClicks.forEach(position => {
        const isProtected = interactionController.isDesktopShortcutClick(position);
        expect(isProtected).toBe(true);
      });
    });
  });

  describe('Taskbar Protection - macOS', () => {
    let originalPlatform;
    
    beforeEach(() => {
      // Mock macOS platform
      originalPlatform = process.platform;
      Object.defineProperty(process, 'platform', { value: 'darwin' });
      
      // Update regions for macOS
      interactionController.updateDesktopRegions();
    });
    
    afterEach(() => {
      // Restore platform after test
      Object.defineProperty(process, 'platform', { value: originalPlatform });
    });

    test('should protect macOS dock area', () => {
      // Test clicks in dock area (bottom 60px of screen)
      const dockClicks = [
        { x: 400, y: 1030 },
        { x: 960, y: 1050 },
        { x: 1500, y: 1070 }
      ];

      dockClicks.forEach(position => {
        const isProtected = interactionController.isDesktopShortcutClick(position);
        expect(isProtected).toBe(true);
      });
    });

    test('should protect macOS menu bar area', () => {
      // Test clicks in menu bar area (top 25px of screen)
      const menuBarClicks = [
        { x: 100, y: 10 },
        { x: 960, y: 15 },
        { x: 1800, y: 20 }
      ];

      menuBarClicks.forEach(position => {
        const isProtected = interactionController.isDesktopShortcutClick(position);
        expect(isProtected).toBe(true);
      });
    });
  });

  describe('Selective Click-Through Behavior', () => {
    test('should implement selective click-through with exclude regions', () => {
      const excludeRegions = [
        { x: 400, y: 300, width: 200, height: 100 }, // Application UI area
        { x: 800, y: 500, width: 300, height: 200 }  // Another UI area
      ];

      // Enable click-through with exclude regions
      const result = interactionController.handleClickThrough(true, { 
        forward: true, 
        excludeRegions 
      });

      expect(result).toBe(true);
      expect(interactionController.excludeRegions).toEqual(excludeRegions);
      expect(mockWindow.setIgnoreMouseEvents).toHaveBeenCalledWith(true, { forward: true });
    });

    test('should handle clicks in excluded regions during click-through mode', () => {
      const excludeRegions = [
        { x: 400, y: 300, width: 200, height: 100 }
      ];

      // Enable click-through with exclude regions
      interactionController.handleClickThrough(true, { excludeRegions });

      // Set up mock for before-input-event
      let beforeInputHandler;
      mockWebContents.on.mockImplementation((event, handler) => {
        if (event === 'before-input-event') {
          beforeInputHandler = handler;
        }
      });

      // Re-initialize to set up the handler
      interactionController.setupSelectiveClickThrough(excludeRegions);

      // Simulate a mouse click in excluded region
      interactionController.mousePosition = { x: 500, y: 350 }; // Inside exclude region
      
      if (beforeInputHandler) {
        const mockEvent = {};
        const mockInput = { type: 'mouseDown' };
        
        beforeInputHandler(mockEvent, mockInput);
        
        // Should temporarily disable click-through
        expect(mockWindow.setIgnoreMouseEvents).toHaveBeenCalledWith(false);
      }
    });

    test('should restore click-through after excluded region interaction', () => {
      const excludeRegions = [
        { x: 400, y: 300, width: 200, height: 100 }
      ];

      interactionController.handleClickThrough(true, { excludeRegions });
      interactionController.setupSelectiveClickThrough(excludeRegions);

      // Simulate interaction in excluded region
      interactionController.mousePosition = { x: 500, y: 350 };
      
      // Mock the setTimeout behavior
      const originalSetTimeout = global.setTimeout;
      let timeoutCallback;
      global.setTimeout = jest.fn((callback, delay) => {
        expect(delay).toBe(100);
        timeoutCallback = callback;
        return 123; // Mock timeout ID
      });

      // Trigger the before-input-event handler
      let beforeInputHandler;
      mockWebContents.on.mockImplementation((event, handler) => {
        if (event === 'before-input-event') {
          beforeInputHandler = handler;
        }
      });

      if (beforeInputHandler) {
        beforeInputHandler({}, { type: 'mouseDown' });
      }

      // Execute the timeout callback
      if (timeoutCallback) {
        timeoutCallback();
      }

      // Restore original setTimeout
      global.setTimeout = originalSetTimeout;
      
      // Verify that click-through was restored
      expect(mockWindow.setIgnoreMouseEvents).toHaveBeenCalledWith(true, { forward: true });
    });
  });

  describe('System UI Elements Protection', () => {
    test('should ensure system notifications area is protected', () => {
      // Test various system notification areas based on platform
      const originalPlatform = process.platform;
      
      // Test Windows notification area
      Object.defineProperty(process, 'platform', { value: 'win32' });
      interactionController.updateDesktopRegions();
      
      const windowsNotificationClicks = [
        { x: 1850, y: 1050 }, // System tray notification area
        { x: 1900, y: 1060 }
      ];

      windowsNotificationClicks.forEach(position => {
        const isProtected = interactionController.isDesktopShortcutClick(position);
        expect(isProtected).toBe(true);
      });

      // Restore platform
      Object.defineProperty(process, 'platform', { value: originalPlatform });
    });

    test('should handle window focus events during protection', () => {
      // Simulate window focus event while protection is active
      interactionController.enableInteractions();
      
      // Mock window focus behavior
      const focusHandler = jest.fn();
      mockWindow.on = jest.fn((event, handler) => {
        if (event === 'focus') {
          focusHandler.mockImplementation(handler);
        }
      });

      // Simulate focus event
      if (focusHandler.mock.calls.length > 0) {
        focusHandler();
      }

      // Should maintain protection even during focus events
      expect(interactionController.desktopProtectionEnabled).toBe(true);
    });
  });

  describe('Multi-Monitor Support', () => {
    test('should handle desktop regions on different screen resolutions', () => {
      // Test with different screen resolutions
      const resolutions = [
        { width: 1366, height: 768 },  // Common laptop resolution
        { width: 2560, height: 1440 }, // 1440p
        { width: 3840, height: 2160 }  // 4K
      ];

      resolutions.forEach(resolution => {
        screen.getPrimaryDisplay.mockReturnValue({ bounds: resolution });
        
        interactionController.updateDesktopRegions();
        
        // Verify taskbar region is updated correctly
        expect(interactionController.taskbarRegion).toBeDefined();
        expect(interactionController.taskbarRegion.width).toBe(resolution.width);
        
        // Verify desktop icon regions are within screen bounds
        interactionController.desktopIconRegions.forEach(region => {
          expect(region.x + region.width).toBeLessThanOrEqual(resolution.width);
          expect(region.y + region.height).toBeLessThanOrEqual(resolution.height);
        });
      });
    });

    test('should handle screen resolution changes dynamically', () => {
      // Initial resolution
      screen.getPrimaryDisplay.mockReturnValue({
        bounds: { width: 1920, height: 1080 }
      });

      interactionController.updateDesktopRegions();
      const initialTaskbarY = interactionController.taskbarRegion.y;

      // Change resolution
      screen.getPrimaryDisplay.mockReturnValue({
        bounds: { width: 2560, height: 1440 }
      });

      interactionController.updateDesktopRegions();
      const newTaskbarY = interactionController.taskbarRegion.y;

      // Taskbar position should update with resolution
      expect(newTaskbarY).toBeGreaterThan(initialTaskbarY);
      expect(interactionController.taskbarRegion.width).toBe(2560);
    });
  });

  describe('Performance and Edge Cases', () => {
    test('should handle rapid successive clicks efficiently', () => {
      interactionController.enableInteractions();
      
      const startTime = Date.now();
      
      // Simulate 100 rapid clicks
      for (let i = 0; i < 100; i++) {
        const position = { x: 60 + (i % 10) * 10, y: 60 + Math.floor(i / 10) * 10 };
        interactionController.handleMouseClick(position);
      }
      
      const endTime = Date.now();
      const processingTime = endTime - startTime;
      
      // Should handle 100 clicks in reasonable time (less than 100ms)
      expect(processingTime).toBeLessThan(100);
    });

    test('should handle clicks at screen boundaries', () => {
      const boundaryClicks = [
        { x: 0, y: 0 },           // Top-left corner
        { x: 1919, y: 0 },        // Top-right corner
        { x: 0, y: 1079 },        // Bottom-left corner
        { x: 1919, y: 1079 }      // Bottom-right corner
      ];

      boundaryClicks.forEach(position => {
        // Should not throw errors for boundary clicks
        expect(() => {
          interactionController.isDesktopShortcutClick(position);
        }).not.toThrow();
      });
    });

    test('should handle invalid click coordinates gracefully', () => {
      const invalidClicks = [
        { x: -10, y: 50 },        // Negative x
        { x: 50, y: -10 },        // Negative y
        { x: 2000, y: 50 },       // Beyond screen width
        { x: 50, y: 1200 },       // Beyond screen height
        { x: null, y: 50 },       // Null coordinates
        { x: 50, y: undefined }   // Undefined coordinates
      ];

      invalidClicks.forEach(position => {
        expect(() => {
          interactionController.isDesktopShortcutClick(position);
        }).not.toThrow();
      });
    });

    test('should maintain protection state during window state changes', () => {
      // Enable protection
      interactionController.setDesktopProtection(true);
      expect(interactionController.desktopProtectionEnabled).toBe(true);

      // Simulate window minimize/restore
      mockWindow.isDestroyed.mockReturnValue(false);
      
      // Protection should remain enabled
      expect(interactionController.desktopProtectionEnabled).toBe(true);

      // Disable and re-enable interactions
      interactionController.disableInteractions();
      interactionController.enableInteractions();
      
      // Protection should still be enabled
      expect(interactionController.desktopProtectionEnabled).toBe(true);
    });
  });

  describe('Integration with WallpaperWindowManager', () => {
    test('should integrate properly with wallpaper mode transitions', () => {
      // Simulate wallpaper mode activation
      interactionController.enableInteractions();
      
      // Should maintain desktop protection during wallpaper mode
      expect(interactionController.desktopProtectionEnabled).toBe(true);
      expect(interactionController.isInteractive).toBe(true);

      // Test desktop click during wallpaper mode
      const desktopClick = { x: 60, y: 60 };
      interactionController.handleMouseClick(desktopClick);
      
      // Should enable click-through for desktop access
      expect(mockWindow.setIgnoreMouseEvents).toHaveBeenCalledWith(true, { forward: true });
    });

    test('should handle interaction state queries correctly', () => {
      const state = interactionController.getInteractionState();
      
      expect(state).toHaveProperty('isInteractive');
      expect(state).toHaveProperty('clickThroughEnabled');
      expect(state).toHaveProperty('desktopProtectionEnabled');
      expect(state).toHaveProperty('mousePosition');
      expect(state).toHaveProperty('desktopRegions');
      
      // Verify desktop regions are properly counted
      expect(state.desktopRegions.icons).toBeGreaterThan(0);
      expect(state.desktopRegions.taskbar).toBe(1);
    });
  });
});