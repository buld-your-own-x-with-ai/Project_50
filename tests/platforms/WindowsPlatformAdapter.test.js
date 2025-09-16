const WindowsPlatformAdapter = require('../../src/platforms/WindowsPlatformAdapter');
const PlatformAdapter = require('../../src/platforms/PlatformAdapter');

// Mock Electron modules
const mockWindow = {
  setAlwaysOnTop: jest.fn(),
  lower: jest.fn(),
  blur: jest.fn(),
  setSkipTaskbar: jest.fn(),
  setPosition: jest.fn(),
  setSize: jest.fn(),
  setIgnoreMouseEvents: jest.fn(),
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

describe('WindowsPlatformAdapter', () => {
  let adapter;

  beforeEach(() => {
    adapter = new WindowsPlatformAdapter();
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

  describe('inheritance', () => {
    it('should extend PlatformAdapter', () => {
      expect(adapter).toBeInstanceOf(PlatformAdapter);
    });

    it('should return correct platform name', () => {
      expect(WindowsPlatformAdapter.getPlatformName()).toBe('win32');
    });
  });

  describe('setWallpaperLevel', () => {
    it('should configure window for wallpaper level successfully', async () => {
      await adapter.setWallpaperLevel(mockWindow);

      expect(mockWindow.setAlwaysOnTop).toHaveBeenCalledWith(false);
      expect(mockWindow.lower).toHaveBeenCalled();
      expect(mockWindow.blur).toHaveBeenCalled();
      expect(adapter.isWallpaperModeEnabled()).toBe(true);
      expect(console.log).toHaveBeenCalledWith('Windows wallpaper level set successfully');
    });

    it('should handle errors when setting wallpaper level', async () => {
      const error = new Error('Test error');
      mockWindow.setAlwaysOnTop.mockImplementation(() => {
        throw error;
      });

      await expect(adapter.setWallpaperLevel(mockWindow))
        .rejects.toThrow('Failed to set wallpaper level on Windows: Test error');
      
      expect(console.error).toHaveBeenCalledWith('Failed to set Windows wallpaper level:', error);
    });
  });

  describe('configureTaskbarBehavior', () => {
    it('should hide window from taskbar by default', async () => {
      await adapter.configureTaskbarBehavior(mockWindow);

      expect(mockWindow.setSkipTaskbar).toHaveBeenCalledWith(true);
      expect(console.log).toHaveBeenCalledWith('Windows taskbar visibility set to: false');
    });

    it('should show window in taskbar when requested', async () => {
      await adapter.configureTaskbarBehavior(mockWindow, true);

      expect(mockWindow.setSkipTaskbar).toHaveBeenCalledWith(false);
      expect(console.log).toHaveBeenCalledWith('Windows taskbar visibility set to: true');
    });

    it('should handle errors when configuring taskbar behavior', async () => {
      const error = new Error('Taskbar error');
      mockWindow.setSkipTaskbar.mockImplementation(() => {
        throw error;
      });

      await expect(adapter.configureTaskbarBehavior(mockWindow))
        .rejects.toThrow('Failed to configure taskbar behavior on Windows: Taskbar error');
    });
  });

  describe('handleDesktopIntegration', () => {
    it('should setup desktop integration successfully', async () => {
      await adapter.handleDesktopIntegration(mockWindow);

      expect(mockWindow.on).toHaveBeenCalledWith('move', expect.any(Function));
      expect(mockWindow.on).toHaveBeenCalledWith('resize', expect.any(Function));
      expect(mockWindow.on).toHaveBeenCalledWith('focus', expect.any(Function));
      expect(mockWindow.on).toHaveBeenCalledWith('show', expect.any(Function));
      expect(mockWindow.setIgnoreMouseEvents).toHaveBeenCalledWith(false);
      expect(console.log).toHaveBeenCalledWith('Windows desktop integration configured');
    });

    it('should handle errors during desktop integration setup', async () => {
      const error = new Error('Integration error');
      mockWindow.on.mockImplementation(() => {
        throw error;
      });

      await expect(adapter.handleDesktopIntegration(mockWindow))
        .rejects.toThrow('Failed to configure desktop integration on Windows: Integration error');
    });
  });

  describe('getWallpaperWindowOptions', () => {
    it('should return correct Windows-specific window options', () => {
      const options = adapter.getWallpaperWindowOptions();

      expect(options).toEqual({
        frame: false,
        transparent: true,
        alwaysOnTop: false,
        skipTaskbar: true,
        resizable: false,
        movable: false,
        minimizable: false,
        maximizable: false,
        focusable: false,
        show: false,
        webPreferences: {
          nodeIntegration: true,
          contextIsolation: false,
          enableRemoteModule: true,
          webSecurity: false
        }
      });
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
        .rejects.toThrow('Failed to handle focus on Windows: Focus error');
    });
  });

  describe('window manipulation prevention', () => {
    let freshAdapter;
    
    beforeEach(() => {
      freshAdapter = new WindowsPlatformAdapter();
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
      freshAdapter = new WindowsPlatformAdapter();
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

  describe('disableWallpaperMode', () => {
    it('should disable wallpaper mode and restore normal behavior', async () => {
      const freshAdapter = new WindowsPlatformAdapter();
      freshAdapter.isWallpaperModeActive = true;

      await freshAdapter.disableWallpaperMode(mockWindow);

      expect(freshAdapter.isWallpaperModeEnabled()).toBe(false);
      expect(mockWindow.setSkipTaskbar).toHaveBeenCalledWith(false);
      expect(mockWindow.setAlwaysOnTop).toHaveBeenCalledWith(false);
      expect(console.log).toHaveBeenCalledWith('Windows wallpaper mode disabled');
    });

    it('should handle errors when disabling wallpaper mode', async () => {
      const freshAdapter = new WindowsPlatformAdapter();
      const error = new Error('Disable error');
      mockWindow.setSkipTaskbar.mockImplementation(() => {
        throw error;
      });

      await expect(freshAdapter.disableWallpaperMode(mockWindow))
        .rejects.toThrow('Failed to disable wallpaper mode on Windows: Disable error');
    });
  });

  describe('isWallpaperModeEnabled', () => {
    it('should return false initially', () => {
      const freshAdapter = new WindowsPlatformAdapter();
      expect(freshAdapter.isWallpaperModeEnabled()).toBe(false);
    });

    it('should return true after enabling wallpaper mode', async () => {
      const freshAdapter = new WindowsPlatformAdapter();
      await freshAdapter.setWallpaperLevel(mockWindow);
      expect(freshAdapter.isWallpaperModeEnabled()).toBe(true);
    });

    it('should return false after disabling wallpaper mode', async () => {
      const freshAdapter = new WindowsPlatformAdapter();
      await freshAdapter.setWallpaperLevel(mockWindow);
      await freshAdapter.disableWallpaperMode(mockWindow);
      expect(freshAdapter.isWallpaperModeEnabled()).toBe(false);
    });
  });
});