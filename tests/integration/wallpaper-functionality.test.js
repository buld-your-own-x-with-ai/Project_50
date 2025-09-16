/**
 * Integration tests for wallpaper functionality
 * Tests complete wallpaper mode activation flow, window positioning, and interaction behavior
 */

const { BrowserWindow, screen } = require('electron');
const WallpaperWindowManager = require('../../src/components/WallpaperWindowManager');
const InteractionController = require('../../src/components/InteractionController');
const ConfigurationManager = require('../../src/config/ConfigurationManager');
const PlatformAdapterFactory = require('../../src/platforms/PlatformAdapterFactory');
const MockDesktopEnvironment = require('../utils/MockDesktopEnvironment');

// Mock Electron modules
jest.mock('electron', () => ({
  BrowserWindow: jest.fn(),
  screen: {
    getPrimaryDisplay: jest.fn(),
    getAllDisplays: jest.fn(),
    on: jest.fn(),
    removeListener: jest.fn()
  },
  app: {
    getPath: jest.fn(() => '/mock/user/data')
  }
}));

// Mock platform adapter factory
jest.mock('../../src/platforms/PlatformAdapterFactory');

describe('Wallpaper Functionality Integration Tests', () => {
  let mockWindow;
  let mockPlatformAdapter;
  let mockDisplay;
  let wallpaperManager;
  let interactionController;
  let configManager;

  beforeEach(() => {
    // Reset all mocks
    jest.clearAllMocks();

    // Mock display
    mockDisplay = {
      bounds: { x: 0, y: 0, width: 1920, height: 1080 }
    };

    // Mock screen
    screen.getPrimaryDisplay.mockReturnValue(mockDisplay);

    // Mock BrowserWindow
    mockWindow = {
      setBounds: jest.fn(),
      setSize: jest.fn(),
      setAlwaysOnTop: jest.fn(),
      setSkipTaskbar: jest.fn(),
      setFocusable: jest.fn(),
      setIgnoreMouseEvents: jest.fn(),
      setLevel: jest.fn(),
      setVisibleOnAllWorkspaces: jest.fn(),
      lower: jest.fn(),
      blur: jest.fn(),
      show: jest.fn(),
      hide: jest.fn(),
      minimize: jest.fn(),
      maximize: jest.fn(),
      destroy: jest.fn(),
      isDestroyed: jest.fn(() => false),
      isVisible: jest.fn(() => true),
      isMinimized: jest.fn(() => false),
      isMaximized: jest.fn(() => false),
      getBounds: jest.fn(() => ({ x: 0, y: 0, width: 1920, height: 1080 })),
      loadURL: jest.fn(() => Promise.resolve()),
      loadFile: jest.fn(() => Promise.resolve()),
      once: jest.fn(),
      on: jest.fn(),
      webContents: {
        on: jest.fn(),
        removeAllListeners: jest.fn()
      }
    };

    BrowserWindow.mockImplementation(() => mockWindow);

    // Mock platform adapter
    mockPlatformAdapter = {
      setWallpaperLevel: jest.fn(() => Promise.resolve()),
      configureTaskbarBehavior: jest.fn(() => Promise.resolve()),
      handleDesktopIntegration: jest.fn(() => Promise.resolve())
    };

    PlatformAdapterFactory.createForCurrentPlatform.mockReturnValue(mockPlatformAdapter);

    // Create instances
    configManager = new ConfigurationManager();
    
    // Mock configuration methods
    configManager.loadConfig = jest.fn(() => Promise.resolve());
    configManager.updateSettings = jest.fn(() => Promise.resolve());
    configManager.isWallpaperModeEnabled = jest.fn(() => false);
    configManager.getCurrentConfig = jest.fn(() => ({}));
  });

  afterEach(() => {
    // Cleanup
    if (wallpaperManager) {
      wallpaperManager.cleanup();
    }
    if (interactionController) {
      interactionController.cleanup();
    }
  });

  describe('Complete Wallpaper Mode Activation Flow', () => {
    test('should successfully activate wallpaper mode from start to finish', async () => {
      // Arrange
      wallpaperManager = new WallpaperWindowManager();
      
      // Act - Create window and enable wallpaper mode
      const window = await wallpaperManager.createWallpaperWindow();
      const result = await wallpaperManager.enableWallpaperMode();

      // Assert
      expect(window).toBe(mockWindow);
      expect(result).toBe(true);
      expect(wallpaperManager.isWallpaperModeActive()).toBe(true);
      
      // Verify platform adapter calls
      expect(mockPlatformAdapter.setWallpaperLevel).toHaveBeenCalledWith(mockWindow);
      expect(mockPlatformAdapter.configureTaskbarBehavior).toHaveBeenCalledWith(mockWindow);
      expect(mockPlatformAdapter.handleDesktopIntegration).toHaveBeenCalledWith(mockWindow);
      
      // Verify window configuration
      expect(mockWindow.lower).toHaveBeenCalled();
      expect(mockWindow.setAlwaysOnTop).toHaveBeenCalledWith(false);
      expect(mockWindow.setIgnoreMouseEvents).toHaveBeenCalledWith(false);
      expect(mockWindow.setFocusable).toHaveBeenCalledWith(false);
    });

    test('should handle wallpaper mode activation failure gracefully', async () => {
      // Arrange
      wallpaperManager = new WallpaperWindowManager();
      mockPlatformAdapter.setWallpaperLevel.mockRejectedValue(new Error('Platform error'));
      
      // Act
      await wallpaperManager.createWallpaperWindow();
      const result = await wallpaperManager.enableWallpaperMode();

      // Assert
      expect(result).toBe(false);
      expect(wallpaperManager.isWallpaperModeActive()).toBe(false);
    });

    test('should successfully deactivate wallpaper mode', async () => {
      // Arrange
      wallpaperManager = new WallpaperWindowManager();
      await wallpaperManager.createWallpaperWindow();
      await wallpaperManager.enableWallpaperMode();
      
      // Act
      const result = await wallpaperManager.disableWallpaperMode();

      // Assert
      expect(result).toBe(true);
      expect(wallpaperManager.isWallpaperModeActive()).toBe(false);
      
      // Verify window restoration
      expect(mockWindow.setAlwaysOnTop).toHaveBeenCalledWith(false);
      expect(mockWindow.setSkipTaskbar).toHaveBeenCalledWith(false);
      expect(mockWindow.setFocusable).toHaveBeenCalledWith(true);
      expect(mockWindow.setIgnoreMouseEvents).toHaveBeenCalledWith(false);
    });

    test('should toggle wallpaper mode correctly', async () => {
      // Arrange
      wallpaperManager = new WallpaperWindowManager();
      await wallpaperManager.createWallpaperWindow();
      
      // Act & Assert - Enable
      let result = await wallpaperManager.toggleWallpaperMode();
      expect(result).toBe(true);
      expect(wallpaperManager.isWallpaperModeActive()).toBe(true);
      
      // Act & Assert - Disable
      result = await wallpaperManager.toggleWallpaperMode();
      expect(result).toBe(true);
      expect(wallpaperManager.isWallpaperModeActive()).toBe(false);
    });
  });

  describe('Window Positioning and Interaction Behavior', () => {
    beforeEach(async () => {
      wallpaperManager = new WallpaperWindowManager();
      await wallpaperManager.createWallpaperWindow();
      interactionController = new InteractionController(mockWindow);
    });

    test('should position window correctly on screen', async () => {
      // Act
      await wallpaperManager.enableWallpaperMode();

      // Assert
      expect(mockWindow.setBounds).toHaveBeenCalledWith({
        x: 0,
        y: 0,
        width: 1920,
        height: 1080
      });
    });

    test('should handle screen resolution changes', async () => {
      // Arrange
      await wallpaperManager.enableWallpaperMode();
      
      // Simulate screen change
      mockDisplay.bounds = { x: 0, y: 0, width: 2560, height: 1440 };
      screen.getPrimaryDisplay.mockReturnValue(mockDisplay);
      
      // Act
      wallpaperManager.handleScreenChanges();

      // Assert
      expect(mockWindow.setBounds).toHaveBeenCalledWith({
        x: 0,
        y: 0,
        width: 2560,
        height: 1440
      });
    });

    test('should prevent unauthorized window movement in wallpaper mode', async () => {
      // Arrange
      await wallpaperManager.enableWallpaperMode();
      
      // Simulate window move event
      const moveHandler = mockWindow.on.mock.calls.find(call => call[0] === 'move')[1];
      const mockEvent = { preventDefault: jest.fn() };
      
      // Act
      moveHandler(mockEvent);

      // Assert
      expect(mockEvent.preventDefault).toHaveBeenCalled();
      expect(mockWindow.setBounds).toHaveBeenCalled();
    });

    test('should prevent unauthorized window resizing in wallpaper mode', async () => {
      // Arrange
      await wallpaperManager.enableWallpaperMode();
      
      // Simulate window resize event
      const resizeHandler = mockWindow.on.mock.calls.find(call => call[0] === 'resize')[1];
      const mockEvent = { preventDefault: jest.fn() };
      
      // Act
      resizeHandler(mockEvent);

      // Assert
      expect(mockEvent.preventDefault).toHaveBeenCalled();
      expect(mockWindow.setSize).toHaveBeenCalledWith(1920, 1080);
    });

    test('should handle focus events correctly in wallpaper mode', async () => {
      // Arrange
      await wallpaperManager.enableWallpaperMode();
      
      // Simulate window focus event
      const focusHandler = mockWindow.on.mock.calls.find(call => call[0] === 'focus')[1];
      
      // Act
      focusHandler();

      // Assert
      expect(mockWindow.blur).toHaveBeenCalled();
    });

    test('should enable and disable interactions correctly', () => {
      // Act & Assert - Enable
      const enableResult = interactionController.enableInteractions();
      expect(enableResult).toBe(true);
      expect(mockWindow.setIgnoreMouseEvents).toHaveBeenCalledWith(false);
      
      // Act & Assert - Disable
      const disableResult = interactionController.disableInteractions();
      expect(disableResult).toBe(true);
      expect(mockWindow.setIgnoreMouseEvents).toHaveBeenCalledWith(true);
    });

    test('should handle click-through behavior correctly', () => {
      // Act & Assert - Enable click-through
      const enableResult = interactionController.handleClickThrough(true, { forward: true });
      expect(enableResult).toBe(true);
      expect(mockWindow.setIgnoreMouseEvents).toHaveBeenCalledWith(true, { forward: true });
      
      // Act & Assert - Disable click-through
      const disableResult = interactionController.handleClickThrough(false);
      expect(disableResult).toBe(true);
      expect(mockWindow.setIgnoreMouseEvents).toHaveBeenCalledWith(false);
    });
  });

  describe('Mock Desktop Environment Testing', () => {
    let mockDesktopEnvironment;

    beforeEach(() => {
      // Create mock desktop environment
      mockDesktopEnvironment = new MockDesktopEnvironment({
        screenWidth: 1920,
        screenHeight: 1080,
        platform: process.platform
      });

      wallpaperManager = new WallpaperWindowManager();
      interactionController = new InteractionController(mockWindow);
    });

    afterEach(() => {
      if (mockDesktopEnvironment) {
        mockDesktopEnvironment.cleanup();
      }
    });

    test('should detect desktop shortcut clicks correctly', () => {
      // Get test positions from mock environment
      const testPositions = mockDesktopEnvironment.generateTestPositions();
      
      // Test desktop icon clicks
      testPositions.desktopIcons.forEach(position => {
        const clickAnalysis = mockDesktopEnvironment.analyzeClick(position);
        expect(clickAnalysis.isDesktop).toBe(true);
        expect(clickAnalysis.type).toBe('desktop-icon');
        expect(clickAnalysis.shouldPassThrough).toBe(true);
        
        // Test with InteractionController
        const isDesktopClick = interactionController.isDesktopShortcutClick(position);
        expect(isDesktopClick).toBe(true);
      });
    });

    test('should detect taskbar clicks correctly', () => {
      // Get test positions from mock environment
      const testPositions = mockDesktopEnvironment.generateTestPositions();
      
      // Test taskbar clicks
      testPositions.taskbar.forEach(position => {
        const clickAnalysis = mockDesktopEnvironment.analyzeClick(position);
        expect(clickAnalysis.isDesktop).toBe(true);
        expect(clickAnalysis.type).toBe('taskbar');
        expect(clickAnalysis.shouldPassThrough).toBe(true);
        
        // Test with InteractionController
        const isTaskbarClick = interactionController.isDesktopShortcutClick(position);
        expect(isTaskbarClick).toBe(true);
      });
    });

    test('should allow application interactions in non-desktop areas', () => {
      // Get test positions from mock environment
      const testPositions = mockDesktopEnvironment.generateTestPositions();
      
      // Test free space clicks
      testPositions.freeSpace.forEach(position => {
        const clickAnalysis = mockDesktopEnvironment.analyzeClick(position);
        expect(clickAnalysis.isDesktop).toBe(false);
        expect(clickAnalysis.type).toBe('application');
        expect(clickAnalysis.shouldPassThrough).toBe(false);
        
        // Test with InteractionController
        const isDesktopClick = interactionController.isDesktopShortcutClick(position);
        expect(isDesktopClick).toBe(false);
      });
    });

    test('should handle multiple monitor scenarios', async () => {
      // Set up multiple monitors in mock environment
      const displays = [
        { width: 1920, height: 1080, x: 0, y: 0 },
        { width: 1920, height: 1080, x: 1920, y: 0 },
        { width: 1366, height: 768, x: 3840, y: 0 }
      ];
      
      mockDesktopEnvironment.setupMultipleMonitors(displays);
      
      // Mock Electron screen API
      screen.getAllDisplays = jest.fn(() => displays.map((display, index) => ({
        id: index,
        bounds: display,
        workArea: display
      })));
      
      // Act
      await wallpaperManager.createWallpaperWindow();
      await wallpaperManager.enableWallpaperMode();

      // Assert - Should position on primary display
      expect(mockWindow.setBounds).toHaveBeenCalledWith({
        x: 0,
        y: 0,
        width: 1920,
        height: 1080
      });
      
      // Verify desktop environment adapted to primary display
      const envState = mockDesktopEnvironment.getState();
      expect(envState.resolution.width).toBe(1920);
      expect(envState.resolution.height).toBe(1080);
    });

    test('should maintain wallpaper behavior during desktop interactions', async () => {
      // Arrange
      await wallpaperManager.createWallpaperWindow();
      await wallpaperManager.enableWallpaperMode();
      
      // Get a desktop icon position from mock environment
      const testPositions = mockDesktopEnvironment.generateTestPositions();
      const desktopIconPosition = testPositions.desktopIcons[0];
      
      // Verify this is indeed a desktop click
      const clickAnalysis = mockDesktopEnvironment.analyzeClick(desktopIconPosition);
      expect(clickAnalysis.isDesktop).toBe(true);
      expect(clickAnalysis.shouldPassThrough).toBe(true);
      
      // Mock input event
      const mockInput = {
        type: 'mouseDown',
        x: desktopIconPosition.x,
        y: desktopIconPosition.y
      };
      
      // Simulate the input event handler
      const inputHandler = mockWindow.webContents.on.mock.calls
        .find(call => call[0] === 'before-input-event')[1];
      
      // Act
      if (inputHandler) {
        inputHandler({}, mockInput);
      }

      // Assert - Should temporarily enable click-through for desktop interactions
      // Note: The actual behavior depends on InteractionController implementation
      const isDesktopClick = interactionController.isDesktopShortcutClick(desktopIconPosition);
      expect(isDesktopClick).toBe(true);
    });

    test('should handle resolution changes in desktop environment', async () => {
      // Arrange
      await wallpaperManager.createWallpaperWindow();
      await wallpaperManager.enableWallpaperMode();
      
      const originalState = mockDesktopEnvironment.getState();
      expect(originalState.resolution.width).toBe(1920);
      expect(originalState.resolution.height).toBe(1080);
      
      // Act - Change resolution
      const changeResult = mockDesktopEnvironment.changeResolution(2560, 1440);
      
      // Update mock display
      mockDisplay.bounds = { x: 0, y: 0, width: 2560, height: 1440 };
      screen.getPrimaryDisplay.mockReturnValue(mockDisplay);
      
      // Trigger screen change in wallpaper manager
      wallpaperManager.handleScreenChanges();
      
      // Assert
      expect(changeResult.newResolution.width).toBe(2560);
      expect(changeResult.newResolution.height).toBe(1440);
      expect(changeResult.affectedElements).toBeGreaterThan(0);
      
      const newState = mockDesktopEnvironment.getState();
      expect(newState.resolution.width).toBe(2560);
      expect(newState.resolution.height).toBe(1440);
      
      // Verify window was resized
      expect(mockWindow.setBounds).toHaveBeenCalledWith({
        x: 0,
        y: 0,
        width: 2560,
        height: 1440
      });
    });

    test('should handle dynamic desktop icon changes', () => {
      // Arrange
      const initialIconCount = mockDesktopEnvironment.getState().desktopIcons;
      
      // Act - Add custom icon
      const customIcon = mockDesktopEnvironment.addDesktopIcon({
        name: 'Test Application',
        x: 200,
        y: 200,
        width: 80,
        height: 80
      });
      
      // Assert
      expect(customIcon).toBeDefined();
      expect(customIcon.name).toBe('Test Application');
      
      const newIconCount = mockDesktopEnvironment.getState().desktopIcons;
      expect(newIconCount).toBe(initialIconCount + 1);
      
      // Test click detection on new icon
      const iconCenter = { x: 240, y: 240 };
      const clickAnalysis = mockDesktopEnvironment.analyzeClick(iconCenter);
      expect(clickAnalysis.isDesktop).toBe(true);
      expect(clickAnalysis.element.name).toBe('Test Application');
      
      // Act - Remove icon
      const removed = mockDesktopEnvironment.removeDesktopIcon(customIcon.id);
      
      // Assert
      expect(removed).toBe(true);
      const finalIconCount = mockDesktopEnvironment.getState().desktopIcons;
      expect(finalIconCount).toBe(initialIconCount);
    });
  });

  describe('Configuration Integration', () => {
    test('should load and apply saved configuration on startup', async () => {
      // Arrange
      const mockConfigManager = {
        loadConfig: jest.fn(() => Promise.resolve()),
        updateSettings: jest.fn(() => Promise.resolve()),
        isWallpaperModeEnabled: jest.fn(() => true),
        getCurrentConfig: jest.fn(() => ({
          enabled: true,
          windowState: {
            isWallpaperMode: true,
            bounds: { x: 0, y: 0, width: 1920, height: 1080 }
          }
        }))
      };
      
      wallpaperManager = new WallpaperWindowManager();
      wallpaperManager.configManager = mockConfigManager;
      
      // Act
      await wallpaperManager.createWallpaperWindow();

      // Assert
      expect(mockConfigManager.loadConfig).toHaveBeenCalled();
      expect(wallpaperManager.isWallpaperModeActive()).toBe(true);
    });

    test('should persist configuration changes', async () => {
      // Arrange
      const mockConfigManager = {
        loadConfig: jest.fn(() => Promise.resolve()),
        updateSettings: jest.fn(() => Promise.resolve()),
        isWallpaperModeEnabled: jest.fn(() => false),
        getCurrentConfig: jest.fn(() => ({}))
      };
      
      wallpaperManager = new WallpaperWindowManager();
      wallpaperManager.configManager = mockConfigManager;
      await wallpaperManager.createWallpaperWindow();
      
      // Act
      await wallpaperManager.enableWallpaperMode();

      // Assert
      expect(mockConfigManager.updateSettings).toHaveBeenCalledWith({ enabled: true });
      expect(mockConfigManager.updateSettings).toHaveBeenCalledWith(
        expect.objectContaining({
          windowState: expect.objectContaining({
            isWallpaperMode: true
          })
        })
      );
    });
  });

  describe('Error Handling and Recovery', () => {
    test('should handle window creation failure gracefully', async () => {
      // Arrange
      BrowserWindow.mockImplementation(() => {
        throw new Error('Window creation failed');
      });
      
      wallpaperManager = new WallpaperWindowManager();

      // Act & Assert
      await expect(wallpaperManager.createWallpaperWindow()).rejects.toThrow('Window creation failed');
    });

    test('should handle platform adapter failure gracefully', async () => {
      // Arrange
      PlatformAdapterFactory.createForCurrentPlatform.mockImplementation(() => {
        throw new Error('Platform not supported');
      });

      // Act & Assert
      expect(() => new WallpaperWindowManager()).toThrow('Platform not supported');
    });

    test('should recover from window state corruption', async () => {
      // Arrange
      configManager.getCurrentConfig.mockReturnValue({
        windowState: null // Corrupted state
      });
      
      wallpaperManager = new WallpaperWindowManager();
      
      // Act
      const window = await wallpaperManager.createWallpaperWindow();

      // Assert - Should create window with default state
      expect(window).toBe(mockWindow);
      expect(wallpaperManager.getWindowState()).toEqual(
        expect.objectContaining({
          isWallpaperMode: false,
          platform: process.platform
        })
      );
    });

    test('should handle destroyed window gracefully', async () => {
      // Arrange
      wallpaperManager = new WallpaperWindowManager();
      await wallpaperManager.createWallpaperWindow();
      
      // Simulate window destruction
      mockWindow.isDestroyed.mockReturnValue(true);
      
      // Act & Assert - Should not throw errors
      expect(() => wallpaperManager.updateWindowPosition()).not.toThrow();
      expect(() => wallpaperManager.handleScreenChanges()).not.toThrow();
      
      // enableWallpaperMode should throw an error for destroyed window, but we catch it
      try {
        const result = await wallpaperManager.enableWallpaperMode();
        expect(result).toBe(false);
      } catch (error) {
        expect(error.message).toBe('Window not available for wallpaper mode');
      }
    });
  });

  describe('Performance and Resource Management', () => {
    test('should cleanup resources properly', async () => {
      // Arrange
      wallpaperManager = new WallpaperWindowManager();
      await wallpaperManager.createWallpaperWindow();
      interactionController = new InteractionController(mockWindow);
      
      // Act
      wallpaperManager.cleanup();
      interactionController.cleanup();

      // Assert
      expect(screen.removeListener).toHaveBeenCalledWith('display-added', expect.any(Function));
      expect(screen.removeListener).toHaveBeenCalledWith('display-removed', expect.any(Function));
      expect(screen.removeListener).toHaveBeenCalledWith('display-metrics-changed', expect.any(Function));
      expect(mockWindow.webContents.removeAllListeners).toHaveBeenCalledWith('before-input-event');
    });

    test('should handle rapid mode switching without memory leaks', async () => {
      // Arrange
      wallpaperManager = new WallpaperWindowManager();
      await wallpaperManager.createWallpaperWindow();
      
      // Act - Rapid toggling
      for (let i = 0; i < 10; i++) {
        await wallpaperManager.toggleWallpaperMode();
      }

      // Assert - Should end in disabled state (started disabled, toggled 10 times)
      expect(wallpaperManager.isWallpaperModeActive()).toBe(false);
      
      // Verify no excessive calls accumulated
      const setAlwaysOnTopCalls = mockWindow.setAlwaysOnTop.mock.calls.length;
      expect(setAlwaysOnTopCalls).toBeGreaterThan(0);
      expect(setAlwaysOnTopCalls).toBeLessThan(50); // Reasonable upper bound
    });
  });
});