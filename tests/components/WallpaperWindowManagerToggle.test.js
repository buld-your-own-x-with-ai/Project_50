const { BrowserWindow, screen } = require('electron');
const WallpaperWindowManager = require('../../src/components/WallpaperWindowManager');
const PlatformAdapterFactory = require('../../src/platforms/PlatformAdapterFactory');
const ConfigurationManager = require('../../src/config/ConfigurationManager');

// Mock Electron modules
jest.mock('electron', () => ({
  BrowserWindow: jest.fn(),
  screen: {
    getPrimaryDisplay: jest.fn(),
    on: jest.fn(),
    removeListener: jest.fn()
  }
}));

// Mock dependencies
jest.mock('../../src/platforms/PlatformAdapterFactory');
jest.mock('../../src/config/ConfigurationManager');

describe('WallpaperWindowManager - Toggle Functionality', () => {
  let windowManager;
  let mockWindow;
  let mockPlatformAdapter;
  let mockConfigManager;

  beforeEach(() => {
    // Reset all mocks
    jest.clearAllMocks();

    // Mock BrowserWindow
    mockWindow = {
      loadURL: jest.fn().mockResolvedValue(),
      loadFile: jest.fn().mockResolvedValue(),
      show: jest.fn(),
      hide: jest.fn(),
      destroy: jest.fn(),
      isDestroyed: jest.fn().mockReturnValue(false),
      setBounds: jest.fn(),
      getBounds: jest.fn().mockReturnValue({ x: 0, y: 0, width: 1920, height: 1080 }),
      setSize: jest.fn(),
      setPosition: jest.fn(),
      lower: jest.fn(),
      blur: jest.fn(),
      setAlwaysOnTop: jest.fn(),
      setSkipTaskbar: jest.fn(),
      setFocusable: jest.fn(),
      setIgnoreMouseEvents: jest.fn(),
      setLevel: jest.fn(),
      setVisibleOnAllWorkspaces: jest.fn(),
      isVisible: jest.fn().mockReturnValue(true),
      isMinimized: jest.fn().mockReturnValue(false),
      isMaximized: jest.fn().mockReturnValue(false),
      minimize: jest.fn(),
      maximize: jest.fn(),
      on: jest.fn(),
      once: jest.fn(),
      removeListener: jest.fn()
    };

    BrowserWindow.mockImplementation(() => mockWindow);

    // Mock screen
    screen.getPrimaryDisplay.mockReturnValue({
      bounds: { width: 1920, height: 1080 }
    });

    // Mock platform adapter
    mockPlatformAdapter = {
      setWallpaperLevel: jest.fn().mockResolvedValue(),
      configureTaskbarBehavior: jest.fn().mockResolvedValue(),
      handleDesktopIntegration: jest.fn().mockResolvedValue()
    };

    PlatformAdapterFactory.createForCurrentPlatform.mockReturnValue(mockPlatformAdapter);

    // Mock configuration manager
    mockConfigManager = {
      loadConfig: jest.fn().mockResolvedValue({}),
      isWallpaperModeEnabled: jest.fn().mockReturnValue(false),
      updateSettings: jest.fn().mockResolvedValue(true),
      getCurrentConfig: jest.fn().mockReturnValue({})
    };

    ConfigurationManager.mockImplementation(() => mockConfigManager);

    // Create window manager instance
    windowManager = new WallpaperWindowManager();
  });

  afterEach(() => {
    if (windowManager) {
      windowManager.cleanup();
    }
  });

  describe('toggleWallpaperMode', () => {
    beforeEach(async () => {
      await windowManager.createWallpaperWindow();
    });

    it('should enable wallpaper mode when currently disabled', async () => {
      windowManager.isWallpaperMode = false;
      const enableSpy = jest.spyOn(windowManager, 'enableWallpaperMode').mockResolvedValue(true);

      const result = await windowManager.toggleWallpaperMode();

      expect(enableSpy).toHaveBeenCalled();
      expect(result).toBe(true);
    });

    it('should disable wallpaper mode when currently enabled', async () => {
      windowManager.isWallpaperMode = true;
      const disableSpy = jest.spyOn(windowManager, 'disableWallpaperMode').mockResolvedValue(true);

      const result = await windowManager.toggleWallpaperMode();

      expect(disableSpy).toHaveBeenCalled();
      expect(result).toBe(true);
    });

    it('should pass options to enable/disable methods', async () => {
      const options = { duration: 500, animate: false };
      windowManager.isWallpaperMode = false;
      const enableSpy = jest.spyOn(windowManager, 'enableWallpaperMode').mockResolvedValue(true);

      await windowManager.toggleWallpaperMode(options);

      expect(enableSpy).toHaveBeenCalledWith(options);
    });
  });

  describe('enableWallpaperMode with transitions', () => {
    beforeEach(async () => {
      await windowManager.createWallpaperWindow();
    });

    it('should enable wallpaper mode with default options', async () => {
      const saveStateSpy = jest.spyOn(windowManager, 'saveWindowState').mockResolvedValue();
      const transitionSpy = jest.spyOn(windowManager, 'performSmoothTransition').mockResolvedValue();
      const persistSpy = jest.spyOn(windowManager, 'persistWindowState').mockResolvedValue();

      const result = await windowManager.enableWallpaperMode();

      expect(saveStateSpy).toHaveBeenCalled();
      expect(transitionSpy).toHaveBeenCalledWith('enable', 300);
      expect(persistSpy).toHaveBeenCalled();
      expect(result).toBe(true);
    });

    it('should enable wallpaper mode with custom options', async () => {
      const options = { duration: 500, animate: false };
      const transitionSpy = jest.spyOn(windowManager, 'performSmoothTransition').mockResolvedValue();

      await windowManager.enableWallpaperMode(options);

      expect(transitionSpy).not.toHaveBeenCalled(); // animate: false
    });

    it('should return true if already enabled', async () => {
      windowManager.isWallpaperMode = true;
      const saveStateSpy = jest.spyOn(windowManager, 'saveWindowState').mockResolvedValue();

      const result = await windowManager.enableWallpaperMode();

      expect(saveStateSpy).not.toHaveBeenCalled();
      expect(result).toBe(true);
    });

    it('should restore state on error', async () => {
      mockPlatformAdapter.setWallpaperLevel.mockRejectedValue(new Error('Platform error'));
      const restoreSpy = jest.spyOn(windowManager, 'restoreWindowState').mockResolvedValue();

      const result = await windowManager.enableWallpaperMode();

      expect(restoreSpy).toHaveBeenCalled();
      expect(result).toBe(false);
    });
  });

  describe('disableWallpaperMode with transitions', () => {
    beforeEach(async () => {
      await windowManager.createWallpaperWindow();
      windowManager.isWallpaperMode = true;
    });

    it('should disable wallpaper mode with default options', async () => {
      const saveStateSpy = jest.spyOn(windowManager, 'saveWindowState').mockResolvedValue();
      const transitionSpy = jest.spyOn(windowManager, 'performSmoothTransition').mockResolvedValue();
      const persistSpy = jest.spyOn(windowManager, 'persistWindowState').mockResolvedValue();

      const result = await windowManager.disableWallpaperMode();

      expect(saveStateSpy).toHaveBeenCalled();
      expect(transitionSpy).toHaveBeenCalledWith('disable', 300);
      expect(persistSpy).toHaveBeenCalled();
      expect(result).toBe(true);
    });

    it('should disable wallpaper mode with custom options', async () => {
      const options = { duration: 1000, animate: true };
      const transitionSpy = jest.spyOn(windowManager, 'performSmoothTransition').mockResolvedValue();

      await windowManager.disableWallpaperMode(options);

      expect(transitionSpy).toHaveBeenCalledWith('disable', 1000);
    });

    it('should return true if already disabled', async () => {
      windowManager.isWallpaperMode = false;
      const saveStateSpy = jest.spyOn(windowManager, 'saveWindowState').mockResolvedValue();

      const result = await windowManager.disableWallpaperMode();

      expect(saveStateSpy).not.toHaveBeenCalled();
      expect(result).toBe(true);
    });

    it('should restore state on error', async () => {
      mockWindow.setAlwaysOnTop.mockImplementation(() => {
        throw new Error('setAlwaysOnTop failed');
      });
      const restoreSpy = jest.spyOn(windowManager, 'restoreWindowState').mockResolvedValue();

      const result = await windowManager.disableWallpaperMode();

      expect(restoreSpy).toHaveBeenCalled();
      expect(result).toBe(false);
    });
  });

  describe('performSmoothTransition', () => {
    beforeEach(async () => {
      await windowManager.createWallpaperWindow();
      jest.spyOn(windowManager, 'sleep').mockResolvedValue();
    });

    it('should perform enable transition', async () => {
      await windowManager.performSmoothTransition('enable', 100);

      expect(mockWindow.setAlwaysOnTop).toHaveBeenCalledWith(false);
      expect(mockWindow.lower).toHaveBeenCalled();
      expect(mockWindow.setFocusable).toHaveBeenCalledWith(false);
    });

    it('should perform disable transition', async () => {
      await windowManager.performSmoothTransition('disable', 100);

      expect(mockWindow.setFocusable).toHaveBeenCalledWith(true);
      expect(mockWindow.setSkipTaskbar).toHaveBeenCalledWith(false);
    });

    it('should handle errors gracefully', async () => {
      mockWindow.lower.mockImplementation(() => {
        throw new Error('lower failed');
      });

      const consoleSpy = jest.spyOn(console, 'error').mockImplementation();
      await windowManager.performSmoothTransition('enable', 100);

      expect(consoleSpy).toHaveBeenCalledWith('Error during smooth transition:', expect.any(Error));
      consoleSpy.mockRestore();
    });

    it('should not perform transition on destroyed window', async () => {
      mockWindow.isDestroyed.mockReturnValue(true);

      await windowManager.performSmoothTransition('enable', 100);

      expect(mockWindow.lower).not.toHaveBeenCalled();
    });
  });

  describe('State Management', () => {
    beforeEach(async () => {
      await windowManager.createWallpaperWindow();
    });

    describe('saveWindowState', () => {
      it('should save current window state', async () => {
        await windowManager.saveWindowState();

        expect(windowManager.savedWindowState).toEqual({
          bounds: { x: 0, y: 0, width: 1920, height: 1080 },
          isVisible: true,
          isMinimized: false,
          isMaximized: false,
          isWallpaperMode: false,
          timestamp: expect.any(Number)
        });
      });

      it('should handle errors gracefully', async () => {
        mockWindow.getBounds.mockImplementation(() => {
          throw new Error('getBounds failed');
        });

        const consoleSpy = jest.spyOn(console, 'error').mockImplementation();
        await windowManager.saveWindowState();

        expect(consoleSpy).toHaveBeenCalledWith('Error saving window state:', expect.any(Error));
        consoleSpy.mockRestore();
      });

      it('should not save state for destroyed window', async () => {
        mockWindow.isDestroyed.mockReturnValue(true);

        await windowManager.saveWindowState();

        expect(windowManager.savedWindowState).toBeNull();
      });
    });

    describe('restoreWindowState', () => {
      beforeEach(() => {
        windowManager.savedWindowState = {
          bounds: { x: 100, y: 100, width: 800, height: 600 },
          isVisible: true,
          isMinimized: false,
          isMaximized: false,
          isWallpaperMode: true
        };
      });

      it('should restore saved window state', async () => {
        await windowManager.restoreWindowState();

        expect(mockWindow.setBounds).toHaveBeenCalledWith({ x: 100, y: 100, width: 800, height: 600 });
        expect(mockWindow.show).toHaveBeenCalled();
        expect(windowManager.isWallpaperMode).toBe(true);
      });

      it('should restore minimized window', async () => {
        windowManager.savedWindowState.isMinimized = true;
        windowManager.savedWindowState.isVisible = false;

        await windowManager.restoreWindowState();

        expect(mockWindow.minimize).toHaveBeenCalled();
      });

      it('should restore maximized window', async () => {
        windowManager.savedWindowState.isMaximized = true;

        await windowManager.restoreWindowState();

        expect(mockWindow.maximize).toHaveBeenCalled();
      });

      it('should hide invisible window', async () => {
        windowManager.savedWindowState.isVisible = false;

        await windowManager.restoreWindowState();

        expect(mockWindow.hide).toHaveBeenCalled();
      });

      it('should handle errors gracefully', async () => {
        mockWindow.setBounds.mockImplementation(() => {
          throw new Error('setBounds failed');
        });

        const consoleSpy = jest.spyOn(console, 'error').mockImplementation();
        await windowManager.restoreWindowState();

        expect(consoleSpy).toHaveBeenCalledWith('Error restoring window state:', expect.any(Error));
        consoleSpy.mockRestore();
      });

      it('should not restore state for destroyed window', async () => {
        mockWindow.isDestroyed.mockReturnValue(true);

        await windowManager.restoreWindowState();

        expect(mockWindow.setBounds).not.toHaveBeenCalled();
      });

      it('should not restore if no saved state exists', async () => {
        windowManager.savedWindowState = null;

        await windowManager.restoreWindowState();

        expect(mockWindow.setBounds).not.toHaveBeenCalled();
      });
    });

    describe('persistWindowState', () => {
      it('should persist window state to configuration', async () => {
        await windowManager.persistWindowState();

        expect(mockConfigManager.updateSettings).toHaveBeenCalledWith({
          windowState: {
            ...windowManager.windowState,
            lastUpdated: expect.any(Number)
          }
        });
      });

      it('should handle errors gracefully', async () => {
        mockConfigManager.updateSettings.mockRejectedValue(new Error('Update failed'));

        const consoleSpy = jest.spyOn(console, 'error').mockImplementation();
        await windowManager.persistWindowState();

        expect(consoleSpy).toHaveBeenCalledWith('Error persisting window state:', expect.any(Error));
        consoleSpy.mockRestore();
      });
    });

    describe('loadPersistedWindowState', () => {
      it('should load persisted window state from configuration', async () => {
        const persistedState = {
          isWallpaperMode: true,
          bounds: { x: 0, y: 0, width: 1920, height: 1080 },
          lastUpdated: Date.now()
        };

        mockConfigManager.getCurrentConfig.mockReturnValue({
          windowState: persistedState
        });

        const result = await windowManager.loadPersistedWindowState();

        expect(windowManager.windowState).toEqual(expect.objectContaining(persistedState));
        expect(result).toBe(true);
      });

      it('should return false if no persisted state exists', async () => {
        mockConfigManager.getCurrentConfig.mockReturnValue({});

        const result = await windowManager.loadPersistedWindowState();

        expect(result).toBe(false);
      });

      it('should handle errors gracefully', async () => {
        mockConfigManager.getCurrentConfig.mockImplementation(() => {
          throw new Error('Config error');
        });

        const consoleSpy = jest.spyOn(console, 'error').mockImplementation();
        const result = await windowManager.loadPersistedWindowState();

        expect(consoleSpy).toHaveBeenCalledWith('Error loading persisted window state:', expect.any(Error));
        expect(result).toBe(false);
        consoleSpy.mockRestore();
      });
    });
  });

  describe('sleep utility', () => {
    it('should create a delay', async () => {
      const start = Date.now();
      await windowManager.sleep(50);
      const end = Date.now();

      expect(end - start).toBeGreaterThanOrEqual(45); // Allow some tolerance
    });
  });
});