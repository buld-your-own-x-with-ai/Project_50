/**
 * Platform-specific integration tests
 * Tests edge cases like multiple monitors, resolution changes, and taskbar/dock integration
 */

const { BrowserWindow, screen } = require('electron');
const WallpaperWindowManager = require('../../src/components/WallpaperWindowManager');
const InteractionController = require('../../src/components/InteractionController');
const PlatformAdapterFactory = require('../../src/platforms/PlatformAdapterFactory');
const WindowsPlatformAdapter = require('../../src/platforms/WindowsPlatformAdapter');
const MacOSPlatformAdapter = require('../../src/platforms/MacOSPlatformAdapter');
const LinuxPlatformAdapter = require('../../src/platforms/LinuxPlatformAdapter');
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

describe('Platform-Specific Integration Tests', () => {
  let mockWindow;
  let mockDisplay;
  let wallpaperManager;
  let interactionController;
  let mockDesktopEnvironment;

  beforeEach(() => {
    // Reset all mocks
    jest.clearAllMocks();

    // Mock display
    mockDisplay = {
      id: 1,
      bounds: { x: 0, y: 0, width: 1920, height: 1080 },
      workArea: { x: 0, y: 0, width: 1920, height: 1040 }, // Account for taskbar
      scaleFactor: 1.0
    };

    // Mock screen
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

  describe('Windows Platform Tests', () => {
    beforeEach(() => {
      // Mock Windows platform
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

    test('should configure Windows-specific wallpaper behavior', async () => {
      // Arrange
      const windowsAdapter = new WindowsPlatformAdapter();
      jest.spyOn(PlatformAdapterFactory, 'createForCurrentPlatform').mockReturnValue(windowsAdapter);
      
      wallpaperManager = new WallpaperWindowManager();
      
      // Act
      await wallpaperManager.createWallpaperWindow();
      await wallpaperManager.enableWallpaperMode();

      // Assert Windows-specific behavior
      expect(mockWindow.setSkipTaskbar).toHaveBeenCalledWith(true);
      expect(mockWindow.setAlwaysOnTop).toHaveBeenCalledWith(false);
      expect(mockWindow.lower).toHaveBeenCalled();
    });

    test('should handle Windows taskbar integration', () => {
      // Arrange
      interactionController = new InteractionController(mockWindow);
      const testPositions = mockDesktopEnvironment.generateTestPositions();
      
      // Act & Assert - Test taskbar clicks
      testPositions.taskbar.forEach(position => {
        const isTaskbarClick = interactionController.isDesktopShortcutClick(position);
        expect(isTaskbarClick).toBe(true);
      });

      // Test start button area specifically
      const startButtonClick = { x: 50, y: 1060 };
      const isStartButtonClick = interactionController.isDesktopShortcutClick(startButtonClick);
      expect(isStartButtonClick).toBe(true);

      // Test system tray area
      const systemTrayClick = { x: 1850, y: 1060 };
      const isSystemTrayClick = interactionController.isDesktopShortcutClick(systemTrayClick);
      expect(isSystemTrayClick).toBe(true);
    });

    test('should handle Windows multiple monitor setup', async () => {
      // Arrange - Multiple monitors common in Windows
      const displays = [
        { id: 1, bounds: { x: 0, y: 0, width: 1920, height: 1080 }, workArea: { x: 0, y: 0, width: 1920, height: 1040 } },
        { id: 2, bounds: { x: 1920, y: 0, width: 1920, height: 1080 }, workArea: { x: 1920, y: 0, width: 1920, height: 1040 } },
        { id: 3, bounds: { x: 0, y: 1080, width: 1366, height: 768 }, workArea: { x: 0, y: 1080, width: 1366, height: 728 } }
      ];

      screen.getAllDisplays.mockReturnValue(displays);
      screen.getPrimaryDisplay.mockReturnValue(displays[0]);

      wallpaperManager = new WallpaperWindowManager();

      // Act
      await wallpaperManager.createWallpaperWindow();
      await wallpaperManager.enableWallpaperMode();

      // Assert - Should use primary display
      expect(mockWindow.setBounds).toHaveBeenCalledWith({
        x: 0,
        y: 0,
        width: 1920,
        height: 1080
      });
    });

    test('should handle Windows high DPI scenarios', async () => {
      // Arrange - High DPI display
      mockDisplay.scaleFactor = 1.5;
      mockDisplay.bounds = { x: 0, y: 0, width: 2880, height: 1620 }; // 1920x1080 at 150% scale
      screen.getPrimaryDisplay.mockReturnValue(mockDisplay);

      wallpaperManager = new WallpaperWindowManager();

      // Act
      await wallpaperManager.createWallpaperWindow();
      await wallpaperManager.enableWallpaperMode();

      // Assert - Should handle scaled dimensions
      expect(mockWindow.setBounds).toHaveBeenCalledWith({
        x: 0,
        y: 0,
        width: 2880,
        height: 1620
      });
    });

    test('should handle Windows taskbar auto-hide behavior', () => {
      // Arrange - Simulate auto-hide taskbar (full screen work area)
      mockDisplay.workArea = { x: 0, y: 0, width: 1920, height: 1080 };
      
      interactionController = new InteractionController(mockWindow);
      
      // Act - Test bottom edge where hidden taskbar would appear
      const bottomEdgeClick = { x: 960, y: 1079 };
      const isTaskbarClick = interactionController.isDesktopShortcutClick(bottomEdgeClick);

      // Assert - Should still detect potential taskbar area
      expect(isTaskbarClick).toBe(true);
    });
  });

  describe('macOS Platform Tests', () => {
    beforeEach(() => {
      // Mock macOS platform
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

    test('should configure macOS-specific wallpaper behavior', async () => {
      // Arrange
      const macosAdapter = new MacOSPlatformAdapter();
      jest.spyOn(PlatformAdapterFactory, 'createForCurrentPlatform').mockReturnValue(macosAdapter);
      
      wallpaperManager = new WallpaperWindowManager();
      
      // Act
      await wallpaperManager.createWallpaperWindow();
      await wallpaperManager.enableWallpaperMode();

      // Assert macOS-specific behavior
      expect(mockWindow.setLevel).toHaveBeenCalledWith(-1); // Behind desktop level
      expect(mockWindow.setVisibleOnAllWorkspaces).toHaveBeenCalledWith(true, expect.any(Object));
    });

    test('should handle macOS dock integration', () => {
      // Arrange
      interactionController = new InteractionController(mockWindow);
      const testPositions = mockDesktopEnvironment.generateTestPositions();
      
      // Act & Assert - Test dock area
      const dockClick = { x: 960, y: 1050 }; // Center of dock area
      const isDockClick = interactionController.isDesktopShortcutClick(dockClick);
      expect(isDockClick).toBe(true);

      // Test dock left edge
      const dockLeftClick = { x: 100, y: 1050 };
      const isDockLeftClick = interactionController.isDesktopShortcutClick(dockLeftClick);
      expect(isDockLeftClick).toBe(true);

      // Test dock right edge
      const dockRightClick = { x: 1820, y: 1050 };
      const isDockRightClick = interactionController.isDesktopShortcutClick(dockRightClick);
      expect(isDockRightClick).toBe(true);
    });

    test('should handle macOS menu bar integration', () => {
      // Arrange
      interactionController = new InteractionController(mockWindow);
      
      // Act & Assert - Test menu bar area
      const menuBarClick = { x: 960, y: 12 }; // Center of menu bar
      const isMenuBarClick = interactionController.isDesktopShortcutClick(menuBarClick);
      expect(isMenuBarClick).toBe(true);

      // Test menu bar left (Apple menu area)
      const appleMenuClick = { x: 20, y: 12 };
      const isAppleMenuClick = interactionController.isDesktopShortcutClick(appleMenuClick);
      expect(isAppleMenuClick).toBe(true);

      // Test menu bar right (status items area)
      const statusItemsClick = { x: 1900, y: 12 };
      const isStatusItemsClick = interactionController.isDesktopShortcutClick(statusItemsClick);
      expect(isStatusItemsClick).toBe(true);
    });

    test('should handle macOS Mission Control integration', async () => {
      // Arrange
      const macosAdapter = new MacOSPlatformAdapter();
      jest.spyOn(PlatformAdapterFactory, 'createForCurrentPlatform').mockReturnValue(macosAdapter);
      
      wallpaperManager = new WallpaperWindowManager();
      await wallpaperManager.createWallpaperWindow();
      
      // Act
      await wallpaperManager.enableWallpaperMode();

      // Assert - Should be visible on all workspaces for Mission Control
      expect(mockWindow.setVisibleOnAllWorkspaces).toHaveBeenCalledWith(true, expect.any(Object));
      expect(mockWindow.setLevel).toHaveBeenCalledWith(-1);
    });

    test('should handle macOS Retina display scaling', async () => {
      // Arrange - Retina display
      mockDisplay.scaleFactor = 2.0;
      mockDisplay.bounds = { x: 0, y: 0, width: 3840, height: 2160 }; // 4K Retina
      screen.getPrimaryDisplay.mockReturnValue(mockDisplay);

      wallpaperManager = new WallpaperWindowManager();

      // Act
      await wallpaperManager.createWallpaperWindow();
      await wallpaperManager.enableWallpaperMode();

      // Assert - Should handle Retina scaling
      expect(mockWindow.setBounds).toHaveBeenCalledWith({
        x: 0,
        y: 0,
        width: 3840,
        height: 2160
      });
    });

    test('should handle macOS dock position changes', () => {
      // Arrange - Test different dock positions
      interactionController = new InteractionController(mockWindow);
      
      // Test bottom dock (default)
      let dockClick = { x: 960, y: 1050 };
      let isDockClick = interactionController.isDesktopShortcutClick(dockClick);
      expect(isDockClick).toBe(true);

      // Simulate left dock position
      // Note: In a real implementation, this would require dock position detection
      const leftDockClick = { x: 30, y: 540 };
      // Currently detected as desktop icon click due to overlap with icon regions
      const isLeftDockClick = interactionController.isDesktopShortcutClick(leftDockClick);
      expect(isLeftDockClick).toBe(true); // Detected as desktop icon, not dock specifically
    });
  });

  describe('Linux Platform Tests', () => {
    beforeEach(() => {
      // Mock Linux platform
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

    test('should configure Linux-specific wallpaper behavior', async () => {
      // Arrange
      const linuxAdapter = new LinuxPlatformAdapter();
      jest.spyOn(PlatformAdapterFactory, 'createForCurrentPlatform').mockReturnValue(linuxAdapter);
      
      wallpaperManager = new WallpaperWindowManager();
      
      // Act
      await wallpaperManager.createWallpaperWindow();
      await wallpaperManager.enableWallpaperMode();

      // Assert Linux-specific behavior
      expect(mockWindow.setSkipTaskbar).toHaveBeenCalledWith(true);
      expect(mockWindow.setAlwaysOnTop).toHaveBeenCalledWith(false);
    });

    test('should handle Linux panel integration (GNOME/KDE)', () => {
      // Arrange
      interactionController = new InteractionController(mockWindow);
      
      // Act & Assert - Test bottom panel (common in most Linux DEs)
      const panelClick = { x: 960, y: 1060 };
      const isPanelClick = interactionController.isDesktopShortcutClick(panelClick);
      expect(isPanelClick).toBe(true);

      // Test activities corner (GNOME)
      const activitiesClick = { x: 10, y: 10 };
      // Note: This would require DE-specific detection in a real implementation
      const isActivitiesClick = interactionController.isDesktopShortcutClick(activitiesClick);
      // Currently not detected as desktop click, would need GNOME-specific logic
      expect(isActivitiesClick).toBe(false);
    });

    test('should handle Linux multiple desktop environments', async () => {
      // Test different DE configurations
      const testConfigurations = [
        { de: 'GNOME', panelPosition: 'top' },
        { de: 'KDE', panelPosition: 'bottom' },
        { de: 'XFCE', panelPosition: 'bottom' },
        { de: 'Unity', panelPosition: 'left' }
      ];

      for (const config of testConfigurations) {
        // Arrange
        process.env.XDG_CURRENT_DESKTOP = config.de;
        
        const linuxAdapter = new LinuxPlatformAdapter();
        jest.spyOn(PlatformAdapterFactory, 'createForCurrentPlatform').mockReturnValue(linuxAdapter);
        
        wallpaperManager = new WallpaperWindowManager();

        // Act
        await wallpaperManager.createWallpaperWindow();
        await wallpaperManager.enableWallpaperMode();

        // Assert - Should work regardless of DE
        expect(mockWindow.setSkipTaskbar).toHaveBeenCalledWith(true);
        
        // Cleanup for next iteration
        wallpaperManager.cleanup();
      }
    });

    test('should handle Linux X11 vs Wayland differences', async () => {
      // Test X11 session
      process.env.XDG_SESSION_TYPE = 'x11';
      
      const linuxAdapter = new LinuxPlatformAdapter();
      jest.spyOn(PlatformAdapterFactory, 'createForCurrentPlatform').mockReturnValue(linuxAdapter);
      
      wallpaperManager = new WallpaperWindowManager();
      
      // Act
      await wallpaperManager.createWallpaperWindow();
      await wallpaperManager.enableWallpaperMode();

      // Assert - Should work on X11
      expect(mockWindow.setSkipTaskbar).toHaveBeenCalledWith(true);
      
      // Test Wayland session
      process.env.XDG_SESSION_TYPE = 'wayland';
      
      // Should still work (Electron handles the differences)
      await wallpaperManager.disableWallpaperMode();
      await wallpaperManager.enableWallpaperMode();
      
      expect(mockWindow.setSkipTaskbar).toHaveBeenCalledWith(true);
    });

    test('should handle Linux multi-monitor setups with different configurations', async () => {
      // Arrange - Complex multi-monitor setup common in Linux
      const displays = [
        { id: 1, bounds: { x: 0, y: 0, width: 1920, height: 1080 }, workArea: { x: 0, y: 0, width: 1920, height: 1040 } },
        { id: 2, bounds: { x: 1920, y: -200, width: 1680, height: 1050 }, workArea: { x: 1920, y: -200, width: 1680, height: 1010 } }, // Different height, offset
        { id: 3, bounds: { x: -1366, y: 0, width: 1366, height: 768 }, workArea: { x: -1366, y: 0, width: 1366, height: 728 } } // Left monitor
      ];

      screen.getAllDisplays.mockReturnValue(displays);
      screen.getPrimaryDisplay.mockReturnValue(displays[0]);

      wallpaperManager = new WallpaperWindowManager();

      // Act
      await wallpaperManager.createWallpaperWindow();
      await wallpaperManager.enableWallpaperMode();

      // Assert - Should handle primary display correctly
      expect(mockWindow.setBounds).toHaveBeenCalledWith({
        x: 0,
        y: 0,
        width: 1920,
        height: 1080
      });
    });
  });

  describe('Cross-Platform Edge Cases', () => {
    test('should handle resolution changes across all platforms', async () => {
      const platforms = ['win32', 'darwin', 'linux'];
      
      for (const platform of platforms) {
        // Arrange
        Object.defineProperty(process, 'platform', {
          value: platform,
          configurable: true
        });

        mockDesktopEnvironment = new MockDesktopEnvironment({
          screenWidth: 1920,
          screenHeight: 1080,
          platform: platform
        });

        wallpaperManager = new WallpaperWindowManager();
        await wallpaperManager.createWallpaperWindow();
        await wallpaperManager.enableWallpaperMode();

        // Act - Simulate resolution change
        const newBounds = { x: 0, y: 0, width: 2560, height: 1440 };
        mockDisplay.bounds = newBounds;
        screen.getPrimaryDisplay.mockReturnValue(mockDisplay);
        
        wallpaperManager.handleScreenChanges();

        // Assert
        expect(mockWindow.setBounds).toHaveBeenCalledWith(newBounds);
        
        // Cleanup
        wallpaperManager.cleanup();
        mockDesktopEnvironment.cleanup();
      }
    });

    test('should handle display scaling across platforms', async () => {
      const scaleFactors = [1.0, 1.25, 1.5, 2.0];
      
      for (const scaleFactor of scaleFactors) {
        // Arrange
        mockDisplay.scaleFactor = scaleFactor;
        const scaledWidth = Math.round(1920 * scaleFactor);
        const scaledHeight = Math.round(1080 * scaleFactor);
        mockDisplay.bounds = { x: 0, y: 0, width: scaledWidth, height: scaledHeight };
        
        screen.getPrimaryDisplay.mockReturnValue(mockDisplay);
        
        wallpaperManager = new WallpaperWindowManager();

        // Act
        await wallpaperManager.createWallpaperWindow();
        await wallpaperManager.enableWallpaperMode();

        // Assert
        expect(mockWindow.setBounds).toHaveBeenCalledWith({
          x: 0,
          y: 0,
          width: scaledWidth,
          height: scaledHeight
        });
        
        // Cleanup
        wallpaperManager.cleanup();
      }
    });

    test('should handle rapid display configuration changes', async () => {
      // Arrange
      wallpaperManager = new WallpaperWindowManager();
      await wallpaperManager.createWallpaperWindow();
      await wallpaperManager.enableWallpaperMode();

      const configurations = [
        { width: 1920, height: 1080 },
        { width: 2560, height: 1440 },
        { width: 1366, height: 768 },
        { width: 3840, height: 2160 },
        { width: 1920, height: 1080 } // Back to original
      ];

      // Act - Rapid configuration changes
      for (const config of configurations) {
        mockDisplay.bounds = { x: 0, y: 0, ...config };
        screen.getPrimaryDisplay.mockReturnValue(mockDisplay);
        wallpaperManager.handleScreenChanges();
        
        // Small delay to simulate real-world timing
        await new Promise(resolve => setTimeout(resolve, 10));
      }

      // Assert - Should end up with final configuration
      expect(mockWindow.setBounds).toHaveBeenLastCalledWith({
        x: 0,
        y: 0,
        width: 1920,
        height: 1080
      });
    });

    test('should maintain performance during frequent interaction tests', () => {
      // Arrange
      interactionController = new InteractionController(mockWindow);
      mockDesktopEnvironment = new MockDesktopEnvironment({
        screenWidth: 1920,
        screenHeight: 1080,
        platform: process.platform
      });

      const testPositions = mockDesktopEnvironment.generateTestPositions();
      const allPositions = [
        ...testPositions.desktopIcons,
        ...testPositions.taskbar,
        ...testPositions.systemUI,
        ...testPositions.freeSpace
      ];

      // Act - Perform many interaction tests
      const startTime = Date.now();
      
      for (let i = 0; i < 1000; i++) {
        const position = allPositions[i % allPositions.length];
        interactionController.isDesktopShortcutClick(position);
      }
      
      const endTime = Date.now();
      const duration = endTime - startTime;

      // Assert - Should complete within reasonable time (less than 1 second for 1000 tests)
      expect(duration).toBeLessThan(1000);
    });
  });
});