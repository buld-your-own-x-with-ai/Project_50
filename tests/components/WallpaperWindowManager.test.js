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

describe('WallpaperWindowManager', () => {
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

  describe('Constructor', () => {
    it('should initialize with default configuration', () => {
      expect(windowManager.window).toBeNull();
      expect(windowManager.isWallpaperMode).toBe(false);
      expect(windowManager.windowState.isWallpaperMode).toBe(false);
      expect(windowManager.windowState.platform).toBe(process.platform);
    });

    it('should create platform adapter on initialization', () => {
      expect(PlatformAdapterFactory.createForCurrentPlatform).toHaveBeenCalled();
      expect(windowManager.platformAdapter).toBe(mockPlatformAdapter);
    });

    it('should throw error if platform adapter creation fails', () => {
      PlatformAdapterFactory.createForCurrentPlatform.mockImplementation(() => {
        throw new Error('Unsupported platform');
      });

      expect(() => new WallpaperWindowManager()).toThrow('Unsupported platform');
    });

    it('should accept custom configuration options', () => {
      const customConfig = { isDev: true, customOption: 'test' };
      const manager = new WallpaperWindowManager(customConfig);
      
      expect(manager.options.isDev).toBe(true);
      expect(manager.options.customOption).toBe('test');
    });
  });

  describe('createWallpaperWindow', () => {
    it('should create window with correct configuration', async () => {
      const window = await windowManager.createWallpaperWindow();

      expect(mockConfigManager.loadConfig).toHaveBeenCalled();
      expect(BrowserWindow).toHaveBeenCalledWith(expect.objectContaining({
        width: 1920,
        height: 1080,
        x: 0,
        y: 0,
        frame: false,
        transparent: true,
        alwaysOnTop: false,
        skipTaskbar: true,
        resizable: false,
        movable: false,
        show: false
      }));
      expect(window).toBe(mockWindow);
    });

    it('should load development URL when in dev mode', async () => {
      windowManager.options.isDev = true;
      await windowManager.createWallpaperWindow();

      expect(mockWindow.loadURL).toHaveBeenCalledWith('http://localhost:3000');
      expect(mockWindow.loadFile).not.toHaveBeenCalled();
    });

    it('should load production file when not in dev mode', async () => {
      windowManager.options.isDev = false;
      await windowManager.createWallpaperWindow();

      expect(mockWindow.loadFile).toHaveBeenCalled();
      expect(mockWindow.loadURL).not.toHaveBeenCalled();
    });

    it('should enable wallpaper mode if configured', async () => {
      mockConfigManager.isWallpaperModeEnabled.mockReturnValue(true);
      const enableSpy = jest.spyOn(windowManager, 'enableWallpaperMode').mockResolvedValue(true);

      await windowManager.createWallpaperWindow();

      expect(enableSpy).toHaveBeenCalled();
    });

    it('should set up screen change detection', async () => {
      await windowManager.createWallpaperWindow();

      expect(screen.on).toHaveBeenCalledWith('display-added', windowManager.handleScreenChanges);
      expect(screen.on).toHaveBeenCalledWith('display-removed', windowManager.handleScreenChanges);
      expect(screen.on).toHaveBeenCalledWith('display-metrics-changed', windowManager.handleScreenChanges);
    });

    it('should handle window creation errors', async () => {
      BrowserWindow.mockImplementation(() => {
        throw new Error('Window creation failed');
      });

      await expect(windowManager.createWallpaperWindow()).rejects.toThrow('Window creation failed');
    });
  });

  describe('Window Event Handlers', () => {
    beforeEach(async () => {
      await windowManager.createWallpaperWindow();
    });

    it('should set up ready-to-show handler', () => {
      expect(mockWindow.once).toHaveBeenCalledWith('ready-to-show', expect.any(Function));
    });

    it('should set up closed handler', () => {
      expect(mockWindow.on).toHaveBeenCalledWith('closed', expect.any(Function));
    });

    it('should set up move handler', () => {
      expect(mockWindow.on).toHaveBeenCalledWith('move', expect.any(Function));
    });

    it('should set up resize handler', () => {
      expect(mockWindow.on).toHaveBeenCalledWith('resize', expect.any(Function));
    });

    it('should prevent window movement in wallpaper mode', () => {
      windowManager.isWallpaperMode = true;
      const moveHandler = mockWindow.on.mock.calls.find(call => call[0] === 'move')[1];
      const mockEvent = { preventDefault: jest.fn() };

      moveHandler(mockEvent);

      expect(mockEvent.preventDefault).toHaveBeenCalled();
    });

    it('should prevent window resizing in wallpaper mode', () => {
      windowManager.isWallpaperMode = true;
      windowManager.windowState.bounds = { width: 1920, height: 1080 };
      const resizeHandler = mockWindow.on.mock.calls.find(call => call[0] === 'resize')[1];
      const mockEvent = { preventDefault: jest.fn() };

      resizeHandler(mockEvent);

      expect(mockEvent.preventDefault).toHaveBeenCalled();
      expect(mockWindow.setSize).toHaveBeenCalledWith(1920, 1080);
    });
  });

  describe('handleScreenChanges', () => {
    beforeEach(async () => {
      await windowManager.createWallpaperWindow();
    });

    it('should update window bounds on screen changes', () => {
      screen.getPrimaryDisplay.mockReturnValue({
        bounds: { width: 2560, height: 1440 }
      });

      windowManager.handleScreenChanges();

      expect(mockWindow.setBounds).toHaveBeenCalledWith({
        x: 0, y: 0, width: 2560, height: 1440
      });
      expect(windowManager.windowState.bounds).toEqual({
        x: 0, y: 0, width: 2560, height: 1440
      });
    });

    it('should handle errors gracefully', () => {
      mockWindow.setBounds.mockImplementation(() => {
        throw new Error('setBounds failed');
      });

      const consoleSpy = jest.spyOn(console, 'error').mockImplementation();
      windowManager.handleScreenChanges();

      expect(consoleSpy).toHaveBeenCalledWith('Error handling screen changes:', expect.any(Error));
      consoleSpy.mockRestore();
    });

    it('should not update destroyed window', () => {
      mockWindow.isDestroyed.mockReturnValue(true);

      windowManager.handleScreenChanges();

      expect(mockWindow.setBounds).not.toHaveBeenCalled();
    });
  });

  describe('updateWindowPosition', () => {
    beforeEach(async () => {
      await windowManager.createWallpaperWindow();
    });

    it('should update window position to (0,0)', () => {
      windowManager.updateWindowPosition();

      expect(mockWindow.setBounds).toHaveBeenCalledWith({
        x: 0, y: 0, width: 1920, height: 1080
      });
    });

    it('should update window state bounds', () => {
      windowManager.updateWindowPosition();

      expect(windowManager.windowState.bounds).toEqual({
        x: 0, y: 0, width: 1920, height: 1080
      });
    });

    it('should handle errors gracefully', () => {
      mockWindow.setBounds.mockImplementation(() => {
        throw new Error('setBounds failed');
      });

      const consoleSpy = jest.spyOn(console, 'error').mockImplementation();
      windowManager.updateWindowPosition();

      expect(consoleSpy).toHaveBeenCalledWith('Error updating window position:', expect.any(Error));
      consoleSpy.mockRestore();
    });
  });

  describe('enableWallpaperMode', () => {
    beforeEach(async () => {
      await windowManager.createWallpaperWindow();
    });

    it('should enable wallpaper mode successfully', async () => {
      const result = await windowManager.enableWallpaperMode();

      expect(mockConfigManager.updateSettings).toHaveBeenCalledWith({ enabled: true });
      expect(mockPlatformAdapter.setWallpaperLevel).toHaveBeenCalledWith(mockWindow);
      expect(mockPlatformAdapter.configureTaskbarBehavior).toHaveBeenCalledWith(mockWindow);
      expect(mockPlatformAdapter.handleDesktopIntegration).toHaveBeenCalledWith(mockWindow);
      expect(windowManager.isWallpaperMode).toBe(true);
      expect(windowManager.windowState.isWallpaperMode).toBe(true);
      expect(result).toBe(true);
    });

    it('should apply wallpaper mode settings', async () => {
      await windowManager.enableWallpaperMode();

      expect(mockWindow.lower).toHaveBeenCalled();
      expect(mockWindow.setAlwaysOnTop).toHaveBeenCalledWith(false);
      expect(mockWindow.setIgnoreMouseEvents).toHaveBeenCalledWith(false);
      expect(mockWindow.setFocusable).toHaveBeenCalledWith(false);
    });

    it('should handle platform adapter errors', async () => {
      mockPlatformAdapter.setWallpaperLevel.mockRejectedValue(new Error('Platform error'));

      const result = await windowManager.enableWallpaperMode();

      expect(result).toBe(false);
      expect(windowManager.isWallpaperMode).toBe(false);
    });

    it('should throw error if window not available', async () => {
      windowManager.window = null;

      await expect(windowManager.enableWallpaperMode()).rejects.toThrow('Window not available for wallpaper mode');
    });
  });

  describe('disableWallpaperMode', () => {
    beforeEach(async () => {
      await windowManager.createWallpaperWindow();
      await windowManager.enableWallpaperMode();
    });

    it('should disable wallpaper mode successfully', async () => {
      const result = await windowManager.disableWallpaperMode();

      expect(mockConfigManager.updateSettings).toHaveBeenCalledWith({ enabled: false });
      expect(mockWindow.setAlwaysOnTop).toHaveBeenCalledWith(false);
      expect(mockWindow.setSkipTaskbar).toHaveBeenCalledWith(false);
      expect(mockWindow.setFocusable).toHaveBeenCalledWith(true);
      expect(mockWindow.setIgnoreMouseEvents).toHaveBeenCalledWith(false);
      expect(windowManager.isWallpaperMode).toBe(false);
      expect(windowManager.windowState.isWallpaperMode).toBe(false);
      expect(result).toBe(true);
    });

    it('should handle macOS specific restoration', async () => {
      const originalPlatform = process.platform;
      Object.defineProperty(process, 'platform', { value: 'darwin' });

      await windowManager.disableWallpaperMode();

      expect(mockWindow.setLevel).toHaveBeenCalledWith(0);
      expect(mockWindow.setVisibleOnAllWorkspaces).toHaveBeenCalledWith(false);

      Object.defineProperty(process, 'platform', { value: originalPlatform });
    });

    it('should handle errors gracefully', async () => {
      mockWindow.setAlwaysOnTop.mockImplementation(() => {
        throw new Error('setAlwaysOnTop failed');
      });

      const result = await windowManager.disableWallpaperMode();

      expect(result).toBe(false);
    });
  });

  describe('Getters and State Management', () => {
    beforeEach(async () => {
      await windowManager.createWallpaperWindow();
    });

    it('should return current window instance', () => {
      expect(windowManager.getWindow()).toBe(mockWindow);
    });

    it('should return current window state', () => {
      const state = windowManager.getWindowState();
      
      expect(state).toEqual(expect.objectContaining({
        isWallpaperMode: false,
        bounds: { x: 0, y: 0, width: 1920, height: 1080 },
        isInteractive: true,
        platform: process.platform
      }));
    });

    it('should return wallpaper mode status', () => {
      expect(windowManager.isWallpaperModeActive()).toBe(false);
      
      windowManager.isWallpaperMode = true;
      expect(windowManager.isWallpaperModeActive()).toBe(true);
    });
  });

  describe('cleanup', () => {
    beforeEach(async () => {
      await windowManager.createWallpaperWindow();
    });

    it('should remove screen event listeners', () => {
      windowManager.cleanup();

      expect(screen.removeListener).toHaveBeenCalledWith('display-added', windowManager.handleScreenChanges);
      expect(screen.removeListener).toHaveBeenCalledWith('display-removed', windowManager.handleScreenChanges);
      expect(screen.removeListener).toHaveBeenCalledWith('display-metrics-changed', windowManager.handleScreenChanges);
    });

    it('should reset window state', () => {
      windowManager.cleanup();

      expect(windowManager.window).toBeNull();
      expect(windowManager.isWallpaperMode).toBe(false);
      expect(windowManager.windowState.isWallpaperMode).toBe(false);
    });
  });

  describe('destroy', () => {
    beforeEach(async () => {
      await windowManager.createWallpaperWindow();
    });

    it('should destroy window and cleanup', () => {
      windowManager.destroy();

      expect(mockWindow.destroy).toHaveBeenCalled();
      expect(windowManager.window).toBeNull();
    });

    it('should not destroy already destroyed window', () => {
      mockWindow.isDestroyed.mockReturnValue(true);
      
      windowManager.destroy();

      expect(mockWindow.destroy).not.toHaveBeenCalled();
    });
  });
});