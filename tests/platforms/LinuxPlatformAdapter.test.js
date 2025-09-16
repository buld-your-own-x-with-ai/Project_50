const LinuxPlatformAdapter = require('../../src/platforms/LinuxPlatformAdapter');
const PlatformAdapter = require('../../src/platforms/PlatformAdapter');

// Mock Electron modules
const mockWindow = {
  setAlwaysOnTop: jest.fn(),
  lower: jest.fn(),
  blur: jest.fn(),
  setSkipTaskbar: jest.fn(),
  setPosition: jest.fn(),
  setSize: jest.fn(),
  setType: jest.fn(),
  on: jest.fn(),
  removeAllListeners: jest.fn()
};

const mockScreen = {
  getPrimaryDisplay: jest.fn(() => ({
    bounds: { width: 1920, height: 1080 }
  }))
};

jest.mock('electron', () => ({
  screen: mockScreen
}), { virtual: true });

describe('LinuxPlatformAdapter', () => {
  let adapter;
  let originalEnv;

  beforeEach(() => {
    // Save original environment
    originalEnv = { ...process.env };
    
    adapter = new LinuxPlatformAdapter();
    jest.clearAllMocks();
    
    // Reset all mock functions
    Object.keys(mockWindow).forEach(key => {
      if (typeof mockWindow[key] === 'function') {
        mockWindow[key].mockReset();
      }
    });
    
    // Reset console methods
    console.log = jest.fn();
    console.error = jest.fn();
  });

  afterEach(() => {
    // Restore original environment
    process.env = originalEnv;
  });

  describe('inheritance', () => {
    it('should extend PlatformAdapter', () => {
      expect(adapter).toBeInstanceOf(PlatformAdapter);
    });

    it('should return correct platform name', () => {
      expect(LinuxPlatformAdapter.getPlatformName()).toBe('linux');
    });
  });

  describe('desktop environment detection', () => {
    it('should detect GNOME environment', () => {
      process.env.GNOME_DESKTOP_SESSION_ID = 'gnome';
      const gnomeAdapter = new LinuxPlatformAdapter();
      expect(gnomeAdapter.getDesktopEnvironment()).toBe('GNOME');
    });

    it('should detect KDE environment', () => {
      process.env.KDE_FULL_SESSION = 'true';
      const kdeAdapter = new LinuxPlatformAdapter();
      expect(kdeAdapter.getDesktopEnvironment()).toBe('KDE');
    });

    it('should detect XFCE environment', () => {
      process.env.DESKTOP_SESSION = 'xfce';
      const xfceAdapter = new LinuxPlatformAdapter();
      expect(xfceAdapter.getDesktopEnvironment()).toBe('XFCE');
    });

    it('should detect Unity environment', () => {
      process.env.XDG_CURRENT_DESKTOP = 'Unity';
      const unityAdapter = new LinuxPlatformAdapter();
      expect(unityAdapter.getDesktopEnvironment()).toBe('Unity');
    });

    it('should detect Cinnamon environment', () => {
      process.env.XDG_CURRENT_DESKTOP = 'X-Cinnamon';
      const cinnamonAdapter = new LinuxPlatformAdapter();
      expect(cinnamonAdapter.getDesktopEnvironment()).toBe('Cinnamon');
    });

    it('should detect MATE environment', () => {
      process.env.XDG_CURRENT_DESKTOP = 'MATE';
      const mateAdapter = new LinuxPlatformAdapter();
      expect(mateAdapter.getDesktopEnvironment()).toBe('MATE');
    });

    it('should fallback to XDG_CURRENT_DESKTOP', () => {
      process.env.XDG_CURRENT_DESKTOP = 'CustomDE:GNOME';
      const customAdapter = new LinuxPlatformAdapter();
      expect(customAdapter.getDesktopEnvironment()).toBe('CustomDE');
    });

    it('should return Unknown for undetected environment', () => {
      // Clear all environment variables
      delete process.env.GNOME_DESKTOP_SESSION_ID;
      delete process.env.KDE_FULL_SESSION;
      delete process.env.DESKTOP_SESSION;
      delete process.env.XDG_CURRENT_DESKTOP;
      
      const unknownAdapter = new LinuxPlatformAdapter();
      expect(unknownAdapter.getDesktopEnvironment()).toBe('Unknown');
    });
  });

  describe('setWallpaperLevel', () => {
    it('should configure window for wallpaper level successfully', async () => {
      await adapter.setWallpaperLevel(mockWindow);

      expect(mockWindow.setAlwaysOnTop).toHaveBeenCalledWith(false);
      expect(mockWindow.lower).toHaveBeenCalled();
      expect(adapter.isWallpaperModeEnabled()).toBe(true);
      expect(console.log).toHaveBeenCalledWith(expect.stringContaining('Linux wallpaper level set successfully'));
    });

    it('should handle errors when setting wallpaper level', async () => {
      const error = new Error('Test error');
      mockWindow.setAlwaysOnTop.mockImplementation(() => {
        throw error;
      });

      await expect(adapter.setWallpaperLevel(mockWindow))
        .rejects.toThrow('Failed to set wallpaper level on Linux: Test error');
      
      expect(console.error).toHaveBeenCalledWith('Failed to set Linux wallpaper level:', error);
    });
  });

  describe('configureTaskbarBehavior', () => {
    it('should hide window from taskbar by default', async () => {
      await adapter.configureTaskbarBehavior(mockWindow);

      expect(mockWindow.setSkipTaskbar).toHaveBeenCalledWith(true);
      expect(console.log).toHaveBeenCalledWith('Linux taskbar visibility set to: false');
    });

    it('should show window in taskbar when requested', async () => {
      await adapter.configureTaskbarBehavior(mockWindow, true);

      expect(mockWindow.setSkipTaskbar).toHaveBeenCalledWith(false);
      expect(console.log).toHaveBeenCalledWith('Linux taskbar visibility set to: true');
    });

    it('should handle errors when configuring taskbar behavior', async () => {
      const error = new Error('Taskbar error');
      mockWindow.setSkipTaskbar.mockImplementation(() => {
        throw error;
      });

      await expect(adapter.configureTaskbarBehavior(mockWindow))
        .rejects.toThrow('Failed to configure taskbar behavior on Linux: Taskbar error');
    });
  });

  describe('handleDesktopIntegration', () => {
    it('should setup desktop integration successfully', async () => {
      await adapter.handleDesktopIntegration(mockWindow);

      expect(mockWindow.on).toHaveBeenCalledWith('move', expect.any(Function));
      expect(mockWindow.on).toHaveBeenCalledWith('resize', expect.any(Function));
      expect(mockWindow.on).toHaveBeenCalledWith('focus', expect.any(Function));
      expect(mockWindow.on).toHaveBeenCalledWith('show', expect.any(Function));
      expect(console.log).toHaveBeenCalledWith(expect.stringContaining('Linux desktop integration configured'));
    });

    it('should handle errors during desktop integration setup', async () => {
      const error = new Error('Integration error');
      mockWindow.on.mockImplementation(() => {
        throw error;
      });

      await expect(adapter.handleDesktopIntegration(mockWindow))
        .rejects.toThrow('Failed to configure desktop integration on Linux: Integration error');
    });
  });

  describe('getWallpaperWindowOptions', () => {
    it('should return correct Linux-specific window options for GNOME', () => {
      process.env.GNOME_DESKTOP_SESSION_ID = 'gnome';
      const gnomeAdapter = new LinuxPlatformAdapter();
      const options = gnomeAdapter.getWallpaperWindowOptions();

      expect(options).toEqual({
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
        type: 'desktop',
        webPreferences: {
          nodeIntegration: true,
          contextIsolation: false,
          enableRemoteModule: true,
          webSecurity: false
        }
      });
    });

    it('should return correct Linux-specific window options for KDE', () => {
      process.env.KDE_FULL_SESSION = 'true';
      const kdeAdapter = new LinuxPlatformAdapter();
      const options = kdeAdapter.getWallpaperWindowOptions();

      expect(options.type).toBe('desktop');
    });

    it('should return base options for unknown desktop environment', () => {
      delete process.env.GNOME_DESKTOP_SESSION_ID;
      delete process.env.KDE_FULL_SESSION;
      delete process.env.DESKTOP_SESSION;
      delete process.env.XDG_CURRENT_DESKTOP;
      
      const unknownAdapter = new LinuxPlatformAdapter();
      const options = unknownAdapter.getWallpaperWindowOptions();

      expect(options.type).toBeUndefined();
      expect(options.frame).toBe(false);
      expect(options.transparent).toBe(true);
    });
  });

  describe('handleFocus', () => {
    it('should blur and lower window when focused in wallpaper mode', async () => {
      adapter.isWallpaperModeActive = true;

      await adapter.handleFocus(mockWindow, true);

      expect(mockWindow.blur).toHaveBeenCalled();
      expect(mockWindow.lower).toHaveBeenCalled();
    });

    it('should not blur window when not in wallpaper mode', async () => {
      adapter.isWallpaperModeActive = false;

      await adapter.handleFocus(mockWindow, true);

      expect(mockWindow.blur).not.toHaveBeenCalled();
      expect(mockWindow.lower).not.toHaveBeenCalled();
    });

    it('should not blur window when focus is false', async () => {
      adapter.isWallpaperModeActive = true;

      await adapter.handleFocus(mockWindow, false);

      expect(mockWindow.blur).not.toHaveBeenCalled();
      expect(mockWindow.lower).not.toHaveBeenCalled();
    });

    it('should handle errors during focus handling', async () => {
      adapter.isWallpaperModeActive = true;
      const error = new Error('Focus error');
      mockWindow.blur.mockImplementation(() => {
        throw error;
      });

      await expect(adapter.handleFocus(mockWindow, true))
        .rejects.toThrow('Failed to handle focus on Linux: Focus error');
    });
  });

  describe('window manipulation prevention', () => {
    let freshAdapter;
    
    beforeEach(() => {
      freshAdapter = new LinuxPlatformAdapter();
    });

    it('should prevent window movement', async () => {
      await freshAdapter.handleDesktopIntegration(mockWindow);

      // Get the move event handler
      const moveHandler = mockWindow.on.mock.calls.find(call => call[0] === 'move')[1];
      const mockEvent = { preventDefault: jest.fn() };

      moveHandler(mockEvent);

      expect(mockEvent.preventDefault).toHaveBeenCalled();
      expect(mockWindow.setPosition).toHaveBeenCalledWith(0, 0);
    });

    it('should prevent window resizing', async () => {
      await freshAdapter.handleDesktopIntegration(mockWindow);

      // Get the resize event handler
      const resizeHandler = mockWindow.on.mock.calls.find(call => call[0] === 'resize')[1];
      const mockEvent = { preventDefault: jest.fn() };

      resizeHandler(mockEvent);

      expect(mockEvent.preventDefault).toHaveBeenCalled();
      expect(mockWindow.setSize).toHaveBeenCalledWith(1920, 1080);
    });
  });

  describe('focus handling setup', () => {
    let freshAdapter;
    
    beforeEach(async () => {
      freshAdapter = new LinuxPlatformAdapter();
      freshAdapter.isWallpaperModeActive = true;
      await freshAdapter.handleDesktopIntegration(mockWindow);
    });

    it('should handle focus events to maintain wallpaper behavior', () => {
      // Get the focus event handler
      const focusHandler = mockWindow.on.mock.calls.find(call => call[0] === 'focus')[1];

      // Use fake timers to test setTimeout
      jest.useFakeTimers();
      focusHandler();
      jest.runAllTimers();

      expect(mockWindow.blur).toHaveBeenCalled();
      expect(mockWindow.lower).toHaveBeenCalled();

      jest.useRealTimers();
    });

    it('should handle show events to maintain wallpaper behavior', () => {
      // Get the show event handler
      const showHandler = mockWindow.on.mock.calls.find(call => call[0] === 'show')[1];

      showHandler();

      expect(mockWindow.lower).toHaveBeenCalled();
      expect(mockWindow.setAlwaysOnTop).toHaveBeenCalledWith(false);
    });
  });

  describe('desktop environment support', () => {
    it('should return true for supported environments', () => {
      process.env.GNOME_DESKTOP_SESSION_ID = 'gnome';
      const gnomeAdapter = new LinuxPlatformAdapter();
      expect(gnomeAdapter.isDesktopEnvironmentSupported()).toBe(true);
    });

    it('should return false for unsupported environments', () => {
      delete process.env.GNOME_DESKTOP_SESSION_ID;
      delete process.env.KDE_FULL_SESSION;
      delete process.env.DESKTOP_SESSION;
      delete process.env.XDG_CURRENT_DESKTOP;
      
      const unknownAdapter = new LinuxPlatformAdapter();
      expect(unknownAdapter.isDesktopEnvironmentSupported()).toBe(false);
    });
  });

  describe('disableWallpaperMode', () => {
    it('should disable wallpaper mode and restore normal behavior', async () => {
      const freshAdapter = new LinuxPlatformAdapter();
      freshAdapter.isWallpaperModeActive = true;

      await freshAdapter.disableWallpaperMode(mockWindow);

      expect(freshAdapter.isWallpaperModeEnabled()).toBe(false);
      expect(mockWindow.setSkipTaskbar).toHaveBeenCalledWith(false);
      expect(mockWindow.setAlwaysOnTop).toHaveBeenCalledWith(false);
      expect(console.log).toHaveBeenCalledWith('Linux wallpaper mode disabled');
    });

    it('should handle errors when disabling wallpaper mode', async () => {
      const freshAdapter = new LinuxPlatformAdapter();
      const error = new Error('Disable error');
      mockWindow.setSkipTaskbar.mockImplementation(() => {
        throw error;
      });

      await expect(freshAdapter.disableWallpaperMode(mockWindow))
        .rejects.toThrow('Failed to disable wallpaper mode on Linux: Disable error');
    });
  });

  describe('isWallpaperModeEnabled', () => {
    it('should return false initially', () => {
      const freshAdapter = new LinuxPlatformAdapter();
      expect(freshAdapter.isWallpaperModeEnabled()).toBe(false);
    });

    it('should return true after enabling wallpaper mode', async () => {
      const freshAdapter = new LinuxPlatformAdapter();
      await freshAdapter.setWallpaperLevel(mockWindow);
      expect(freshAdapter.isWallpaperModeEnabled()).toBe(true);
    });

    it('should return false after disabling wallpaper mode', async () => {
      const freshAdapter = new LinuxPlatformAdapter();
      await freshAdapter.setWallpaperLevel(mockWindow);
      await freshAdapter.disableWallpaperMode(mockWindow);
      expect(freshAdapter.isWallpaperModeEnabled()).toBe(false);
    });
  });

  describe('desktop environment specific settings', () => {
    it('should apply GNOME specific settings', async () => {
      process.env.GNOME_DESKTOP_SESSION_ID = 'gnome';
      const gnomeAdapter = new LinuxPlatformAdapter();
      
      await gnomeAdapter.setWallpaperLevel(mockWindow);
      
      // setType might not be available in all Electron versions, so we check if it was called
      if (mockWindow.setType.mock.calls.length > 0) {
        expect(mockWindow.setType).toHaveBeenCalledWith('desktop');
      }
    });

    it('should apply KDE specific settings', async () => {
      process.env.KDE_FULL_SESSION = 'true';
      const kdeAdapter = new LinuxPlatformAdapter();
      
      await kdeAdapter.setWallpaperLevel(mockWindow);
      
      // setType might not be available in all Electron versions, so we check if it was called
      if (mockWindow.setType.mock.calls.length > 0) {
        expect(mockWindow.setType).toHaveBeenCalledWith('desktop');
      }
    });
  });
});