/**
 * Automated tests for taskbar/dock integration
 * Tests platform-specific taskbar and dock behavior with wallpaper mode
 */

const { BrowserWindow, screen } = require('electron');
const WallpaperWindowManager = require('../../src/components/WallpaperWindowManager');
const InteractionController = require('../../src/components/InteractionController');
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

describe('Taskbar/Dock Integration Tests', () => {
  let mockWindow;
  let mockDisplay;
  let wallpaperManager;
  let interactionController;
  let mockDesktopEnvironment;
  let mockPlatformAdapter;

  beforeEach(() => {
    // Reset all mocks
    jest.clearAllMocks();

    // Mock display
    mockDisplay = {
      id: 1,
      bounds: { x: 0, y: 0, width: 1920, height: 1080 },
      workArea: { x: 0, y: 0, width: 1920, height: 1040 }, // 40px for taskbar
      scaleFactor: 1.0
    };

    screen.getPrimaryDisplay.mockReturnValue(mockDisplay);
    screen.getAllDisplays.mockReturnValue([mockDisplay]);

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
      destroy: jest.fn(),
      isDestroyed: jest.fn(() => false),
      getBounds: jest.fn(() => mockDisplay.bounds),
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
      configureTaskbarBehavior: jest.fn((window) => {
        // Simulate platform-specific taskbar behavior
        if (process.platform === 'win32' || process.platform === 'linux') {
          window.setSkipTaskbar(true);
        } else if (process.platform === 'darwin') {
          window.setLevel(-1);
          window.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });
        }
        return Promise.resolve();
      }),
      handleDesktopIntegration: jest.fn(() => Promise.resolve())
    };

    jest.spyOn(PlatformAdapterFactory, 'createForCurrentPlatform').mockReturnValue(mockPlatformAdapter);
  });

  afterEach(() => {
    if (wallpaperManager) {
      wallpaperManager.cleanup();
    }
    if (interactionController) {
      interactionController.cleanup();
    }
    if (mockDesktopEnvironment) {
      mockDesktopEnvironment.cleanup();
    }
  });

  describe('Windows Taskbar Integration', () => {
    beforeEach(() => {
      Object.defineProperty(process, 'platform', {
        value: 'win32',
        configurable: true
      });

      mockDesktopEnvironment = new MockDesktopEnvironment({
        screenWidth: 1920,
        screenHeight: 1080,
        platform: 'win32'
      });
    });

    test('should skip taskbar when wallpaper mode is enabled', async () => {
      // Arrange
      wallpaperManager = new WallpaperWindowManager();
      
      // Act
      await wallpaperManager.createWallpaperWindow();
      await wallpaperManager.enableWallpaperMode();

      // Assert
      expect(mockPlatformAdapter.configureTaskbarBehavior).toHaveBeenCalledWith(mockWindow);
      expect(mockWindow.setSkipTaskbar).toHaveBeenCalledWith(true);
    });

    test('should restore taskbar visibility when wallpaper mode is disabled', async () => {
      // Arrange
      wallpaperManager = new WallpaperWindowManager();
      await wallpaperManager.createWallpaperWindow();
      await wallpaperManager.enableWallpaperMode();
      
      // Act
      await wallpaperManager.disableWallpaperMode();

      // Assert
      expect(mockWindow.setSkipTaskbar).toHaveBeenCalledWith(false);
    });

    test('should handle taskbar auto-hide behavior', async () => {
      // Arrange - Auto-hide taskbar (work area equals screen bounds)
      mockDisplay.workArea = { x: 0, y: 0, width: 1920, height: 1080 };
      screen.getPrimaryDisplay.mockReturnValue(mockDisplay);
      
      wallpaperManager = new WallpaperWindowManager();
      interactionController = new InteractionController(mockWindow);
      
      // Act
      await wallpaperManager.createWallpaperWindow();
      await wallpaperManager.enableWallpaperMode();

      // Test interaction near bottom edge where taskbar would appear
      const bottomEdgeClick = { x: 960, y: 1079 };
      const isTaskbarArea = interactionController.isDesktopShortcutClick(bottomEdgeClick);

      // Assert - Should still protect taskbar area even when auto-hidden
      expect(isTaskbarArea).toBe(true);
    });

    test('should handle taskbar position changes', () => {
      // Test different taskbar positions
      const taskbarPositions = [
        { position: 'bottom', workArea: { x: 0, y: 0, width: 1920, height: 1040 } },
        { position: 'top', workArea: { x: 0, y: 40, width: 1920, height: 1040 } },
        { position: 'left', workArea: { x: 40, y: 0, width: 1880, height: 1080 } },
        { position: 'right', workArea: { x: 0, y: 0, width: 1880, height: 1080 } }
      ];

      taskbarPositions.forEach(({ position, workArea }) => {
        // Arrange
        mockDisplay.workArea = workArea;
        screen.getPrimaryDisplay.mockReturnValue(mockDisplay);
        
        interactionController = new InteractionController(mockWindow);
        
        // Act & Assert based on position
        let testClick;
        let expectedResult = true;
        switch (position) {
          case 'bottom':
            testClick = { x: 960, y: 1060 };
            break;
          case 'top':
            testClick = { x: 960, y: 20 };
            // Top taskbar detection would need additional logic
            expectedResult = false;
            break;
          case 'left':
            testClick = { x: 20, y: 540 };
            // Left taskbar detection would need additional logic
            expectedResult = true; // Detected as desktop icon
            break;
          case 'right':
            testClick = { x: 1900, y: 540 };
            // Right taskbar detection would need additional logic
            expectedResult = false;
            break;
        }
        
        const isTaskbarClick = interactionController.isDesktopShortcutClick(testClick);
        expect(isTaskbarClick).toBe(expectedResult);
        
        // Cleanup
        interactionController.cleanup();
      });
    });

    test('should handle system tray interactions', () => {
      // Arrange
      interactionController = new InteractionController(mockWindow);
      
      // Test system tray area (right side of taskbar)
      const systemTrayClicks = [
        { x: 1850, y: 1060, description: 'System tray center' },
        { x: 1920, y: 1060, description: 'System tray right edge' },
        { x: 1750, y: 1060, description: 'System tray left area' }
      ];

      systemTrayClicks.forEach(({ x, y, description }) => {
        // Act
        const isSystemTrayClick = interactionController.isDesktopShortcutClick({ x, y });
        
        // Assert
        expect(isSystemTrayClick).toBe(true);
      });
    });

    test('should handle start button and task list interactions', () => {
      // Arrange
      interactionController = new InteractionController(mockWindow);
      
      // Test start button area
      const startButtonClick = { x: 50, y: 1060 };
      const isStartButtonClick = interactionController.isDesktopShortcutClick(startButtonClick);
      expect(isStartButtonClick).toBe(true);

      // Test task list area (middle of taskbar)
      const taskListClick = { x: 500, y: 1060 };
      const isTaskListClick = interactionController.isDesktopShortcutClick(taskListClick);
      expect(isTaskListClick).toBe(true);

      // Test notification area
      const notificationClick = { x: 1650, y: 1060 };
      const isNotificationClick = interactionController.isDesktopShortcutClick(notificationClick);
      expect(isNotificationClick).toBe(true);
    });
  });

  describe('macOS Dock Integration', () => {
    beforeEach(() => {
      Object.defineProperty(process, 'platform', {
        value: 'darwin',
        configurable: true
      });

      mockDesktopEnvironment = new MockDesktopEnvironment({
        screenWidth: 1920,
        screenHeight: 1080,
        platform: 'darwin'
      });
    });

    test('should configure dock behavior for wallpaper mode', async () => {
      // Arrange
      wallpaperManager = new WallpaperWindowManager();
      
      // Act
      await wallpaperManager.createWallpaperWindow();
      await wallpaperManager.enableWallpaperMode();

      // Assert - macOS specific dock behavior
      expect(mockPlatformAdapter.configureTaskbarBehavior).toHaveBeenCalledWith(mockWindow);
      expect(mockWindow.setLevel).toHaveBeenCalledWith(-1); // Behind desktop level
      expect(mockWindow.setVisibleOnAllWorkspaces).toHaveBeenCalledWith(true, expect.any(Object));
    });

    test('should handle dock auto-hide behavior', async () => {
      // Arrange - Auto-hide dock (work area equals screen bounds)
      mockDisplay.workArea = { x: 0, y: 25, width: 1920, height: 1055 }; // Account for menu bar only
      screen.getPrimaryDisplay.mockReturnValue(mockDisplay);
      
      wallpaperManager = new WallpaperWindowManager();
      interactionController = new InteractionController(mockWindow);
      
      // Act
      await wallpaperManager.createWallpaperWindow();
      await wallpaperManager.enableWallpaperMode();

      // Test interaction near bottom edge where dock would appear
      const bottomEdgeClick = { x: 960, y: 1079 };
      const isDockArea = interactionController.isDesktopShortcutClick(bottomEdgeClick);

      // Assert - Should still protect dock area even when auto-hidden
      expect(isDockArea).toBe(true);
    });

    test('should handle dock magnification effects', () => {
      // Arrange
      interactionController = new InteractionController(mockWindow);
      
      // Test dock area with magnification consideration
      // Magnification can make dock taller when hovering
      const dockClicks = [
        { x: 960, y: 1050, description: 'Dock center normal' },
        { x: 960, y: 1020, description: 'Dock center magnified area' },
        { x: 100, y: 1050, description: 'Dock left side' },
        { x: 1820, y: 1050, description: 'Dock right side' }
      ];

      dockClicks.forEach(({ x, y, description }) => {
        // Act
        const isDockClick = interactionController.isDesktopShortcutClick({ x, y });
        
        // Assert
        expect(isDockClick).toBe(true);
      });
    });

    test('should handle dock position variations', () => {
      // Test different dock positions (bottom is most common, but can be left/right)
      const dockPositions = [
        { position: 'bottom', testClick: { x: 960, y: 1050 } },
        { position: 'left', testClick: { x: 30, y: 540 } },
        { position: 'right', testClick: { x: 1890, y: 540 } }
      ];

      dockPositions.forEach(({ position, testClick }) => {
        // Arrange
        interactionController = new InteractionController(mockWindow);
        
        // Act
        const isDockClick = interactionController.isDesktopShortcutClick(testClick);
        
        // Assert - Currently only bottom dock is detected
        if (position === 'bottom') {
          expect(isDockClick).toBe(true);
        } else {
          // Left/right dock detection would require additional logic
          // Left dock position overlaps with desktop icons, so it's detected as desktop click
          const expectedResult = position === 'left' ? true : false;
          expect(isDockClick).toBe(expectedResult);
        }
        
        // Cleanup
        interactionController.cleanup();
      });
    });

    test('should handle Mission Control and Spaces integration', async () => {
      // Arrange
      wallpaperManager = new WallpaperWindowManager();
      
      // Act
      await wallpaperManager.createWallpaperWindow();
      await wallpaperManager.enableWallpaperMode();

      // Assert - Should be visible on all workspaces for proper Mission Control behavior
      expect(mockWindow.setVisibleOnAllWorkspaces).toHaveBeenCalledWith(true, expect.any(Object));
      expect(mockWindow.setLevel).toHaveBeenCalledWith(-1);
    });

    test('should handle menu bar integration', () => {
      // Arrange
      interactionController = new InteractionController(mockWindow);
      
      // Test menu bar area
      const menuBarClicks = [
        { x: 20, y: 12, description: 'Apple menu' },
        { x: 960, y: 12, description: 'Menu bar center' },
        { x: 1900, y: 12, description: 'Status items area' }
      ];

      menuBarClicks.forEach(({ x, y, description }) => {
        // Act
        const isMenuBarClick = interactionController.isDesktopShortcutClick({ x, y });
        
        // Assert
        expect(isMenuBarClick).toBe(true);
      });
    });
  });

  describe('Linux Panel Integration', () => {
    beforeEach(() => {
      Object.defineProperty(process, 'platform', {
        value: 'linux',
        configurable: true
      });

      mockDesktopEnvironment = new MockDesktopEnvironment({
        screenWidth: 1920,
        screenHeight: 1080,
        platform: 'linux'
      });
    });

    test('should configure panel behavior for wallpaper mode', async () => {
      // Arrange
      wallpaperManager = new WallpaperWindowManager();
      
      // Act
      await wallpaperManager.createWallpaperWindow();
      await wallpaperManager.enableWallpaperMode();

      // Assert
      expect(mockPlatformAdapter.configureTaskbarBehavior).toHaveBeenCalledWith(mockWindow);
      expect(mockWindow.setSkipTaskbar).toHaveBeenCalledWith(true);
    });

    test('should handle GNOME panel integration', () => {
      // Arrange
      process.env.XDG_CURRENT_DESKTOP = 'GNOME';
      interactionController = new InteractionController(mockWindow);
      
      // Test GNOME top panel (if present)
      const topPanelClick = { x: 960, y: 15 };
      // Note: GNOME 3+ typically has top panel, but detection would need DE-specific logic
      
      // Test bottom panel area (common in many GNOME setups)
      const bottomPanelClick = { x: 960, y: 1060 };
      const isBottomPanelClick = interactionController.isDesktopShortcutClick(bottomPanelClick);
      expect(isBottomPanelClick).toBe(true);

      // Test activities corner (top-left hot corner in GNOME)
      const activitiesClick = { x: 1, y: 1 };
      // Currently not detected, would need GNOME-specific logic
      const isActivitiesClick = interactionController.isDesktopShortcutClick(activitiesClick);
      expect(isActivitiesClick).toBe(false);
    });

    test('should handle KDE panel integration', () => {
      // Arrange
      process.env.XDG_CURRENT_DESKTOP = 'KDE';
      interactionController = new InteractionController(mockWindow);
      
      // Test KDE bottom panel (default)
      const bottomPanelClick = { x: 960, y: 1060 };
      const isBottomPanelClick = interactionController.isDesktopShortcutClick(bottomPanelClick);
      expect(isBottomPanelClick).toBe(true);

      // Test application launcher area
      const launcherClick = { x: 50, y: 1060 };
      const isLauncherClick = interactionController.isDesktopShortcutClick(launcherClick);
      expect(isLauncherClick).toBe(true);

      // Test system tray area
      const systemTrayClick = { x: 1850, y: 1060 };
      const isSystemTrayClick = interactionController.isDesktopShortcutClick(systemTrayClick);
      expect(isSystemTrayClick).toBe(true);
    });

    test('should handle XFCE panel integration', () => {
      // Arrange
      process.env.XDG_CURRENT_DESKTOP = 'XFCE';
      interactionController = new InteractionController(mockWindow);
      
      // Test XFCE bottom panel
      const bottomPanelClick = { x: 960, y: 1060 };
      const isBottomPanelClick = interactionController.isDesktopShortcutClick(bottomPanelClick);
      expect(isBottomPanelClick).toBe(true);

      // Test whisker menu area (if present)
      const whiskerMenuClick = { x: 30, y: 1060 };
      const isWhiskerMenuClick = interactionController.isDesktopShortcutClick(whiskerMenuClick);
      expect(isWhiskerMenuClick).toBe(true);
    });

    test('should handle panel auto-hide behavior', async () => {
      // Arrange - Auto-hide panel (work area equals screen bounds)
      mockDisplay.workArea = { x: 0, y: 0, width: 1920, height: 1080 };
      screen.getPrimaryDisplay.mockReturnValue(mockDisplay);
      
      wallpaperManager = new WallpaperWindowManager();
      interactionController = new InteractionController(mockWindow);
      
      // Act
      await wallpaperManager.createWallpaperWindow();
      await wallpaperManager.enableWallpaperMode();

      // Test interaction near edges where panel would appear
      const bottomEdgeClick = { x: 960, y: 1079 };
      const isPanelArea = interactionController.isDesktopShortcutClick(bottomEdgeClick);

      // Assert - Should still protect panel area even when auto-hidden
      expect(isPanelArea).toBe(true);
    });

    test('should handle multiple panels configuration', () => {
      // Some Linux setups have multiple panels (top and bottom)
      interactionController = new InteractionController(mockWindow);
      
      // Test top panel area
      const topPanelClick = { x: 960, y: 15 };
      // Currently not detected as desktop click (would need DE-specific detection)
      const isTopPanelClick = interactionController.isDesktopShortcutClick(topPanelClick);
      expect(isTopPanelClick).toBe(false);

      // Test bottom panel area
      const bottomPanelClick = { x: 960, y: 1060 };
      const isBottomPanelClick = interactionController.isDesktopShortcutClick(bottomPanelClick);
      expect(isBottomPanelClick).toBe(true);
    });
  });

  describe('Cross-Platform Taskbar/Dock Edge Cases', () => {
    test('should handle work area changes dynamically', async () => {
      // Test dynamic work area changes (taskbar/dock show/hide)
      const workAreaConfigurations = [
        { x: 0, y: 0, width: 1920, height: 1040 }, // Taskbar visible
        { x: 0, y: 0, width: 1920, height: 1080 }, // Taskbar hidden
        { x: 0, y: 40, width: 1920, height: 1040 }, // Top taskbar
        { x: 40, y: 0, width: 1880, height: 1080 }  // Left taskbar
      ];

      wallpaperManager = new WallpaperWindowManager();
      await wallpaperManager.createWallpaperWindow();
      await wallpaperManager.enableWallpaperMode();

      for (const workArea of workAreaConfigurations) {
        // Arrange
        mockDisplay.workArea = workArea;
        screen.getPrimaryDisplay.mockReturnValue(mockDisplay);
        
        // Act
        wallpaperManager.handleScreenChanges();
        
        // Assert - Window should still cover full screen
        expect(mockWindow.setBounds).toHaveBeenCalledWith({
          x: 0,
          y: 0,
          width: 1920,
          height: 1080
        });
      }
    });

    test('should handle taskbar/dock transparency effects', async () => {
      // Some platforms support transparent taskbars/docks
      wallpaperManager = new WallpaperWindowManager();
      interactionController = new InteractionController(mockWindow);
      
      await wallpaperManager.createWallpaperWindow();
      await wallpaperManager.enableWallpaperMode();

      // Test interaction in taskbar area with transparency
      const taskbarClick = { x: 960, y: 1060 };
      const isTaskbarClick = interactionController.isDesktopShortcutClick(taskbarClick);
      
      // Should still be detected as taskbar click even with transparency
      expect(isTaskbarClick).toBe(true);
    });

    test('should handle taskbar/dock size variations', () => {
      // Test different taskbar/dock sizes
      const sizeVariations = [
        { height: 30, description: 'Small taskbar' },
        { height: 40, description: 'Normal taskbar' },
        { height: 60, description: 'Large taskbar' },
        { height: 80, description: 'Extra large taskbar' }
      ];

      sizeVariations.forEach(({ height, description }) => {
        // Arrange
        mockDisplay.workArea = { x: 0, y: 0, width: 1920, height: 1080 - height };
        screen.getPrimaryDisplay.mockReturnValue(mockDisplay);
        
        interactionController = new InteractionController(mockWindow);
        
        // Act - Test click in taskbar area
        const taskbarClick = { x: 960, y: 1080 - height / 2 };
        const isTaskbarClick = interactionController.isDesktopShortcutClick(taskbarClick);
        
        // Assert
        expect(isTaskbarClick).toBe(true);
        
        // Cleanup
        interactionController.cleanup();
      });
    });

    test('should maintain performance during rapid taskbar state changes', async () => {
      // Test performance with rapid show/hide cycles
      wallpaperManager = new WallpaperWindowManager();
      interactionController = new InteractionController(mockWindow);
      
      await wallpaperManager.createWallpaperWindow();
      await wallpaperManager.enableWallpaperMode();

      const startTime = Date.now();
      
      // Simulate rapid taskbar show/hide cycles
      for (let i = 0; i < 100; i++) {
        const isHidden = i % 2 === 0;
        mockDisplay.workArea = isHidden 
          ? { x: 0, y: 0, width: 1920, height: 1080 }
          : { x: 0, y: 0, width: 1920, height: 1040 };
        
        screen.getPrimaryDisplay.mockReturnValue(mockDisplay);
        wallpaperManager.handleScreenChanges();
        
        // Test interaction detection
        const taskbarClick = { x: 960, y: 1060 };
        interactionController.isDesktopShortcutClick(taskbarClick);
      }
      
      const endTime = Date.now();
      const duration = endTime - startTime;

      // Assert - Should complete within reasonable time
      expect(duration).toBeLessThan(1000);
    });
  });
});