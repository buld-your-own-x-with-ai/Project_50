const MacOSPlatformAdapter = require('../../src/platforms/MacOSPlatformAdapter');
const PlatformAdapter = require('../../src/platforms/PlatformAdapter');

// Mock Electron modules
const mockWindow = {
  setLevel: jest.fn(),
  setAlwaysOnTop: jest.fn(),
  lower: jest.fn(),
  blur: jest.fn(),
  setSkipTaskbar: jest.fn(),
  setVisibleOnAllWorkspaces: jest.fn(),
  setPosition: jest.fn(),
  setSize: jest.fn(),
  setFullScreen: jest.fn(),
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

describe('MacOSPlatformAdapter', () => {
  let adapter;

  beforeEach(() => {
    adapter = new MacOSPlatformAdapter();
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
      expect(MacOSPlatformAdapter.getPlatformName()).toBe('darwin');
    });
  });

  describe('setWallpaperLevel', () => {
    it('should configure window for wallpaper level successfully', async () => {
      await adapter.setWallpaperLevel(mockWindow);

      expect(mockWindow.setLevel).toHaveBeenCalledWith(-1);
      expect(mockWindow.setAlwaysOnTop).toHaveBeenCalledWith(false);
      expect(mockWindow.lower).toHaveBeenCalled();
      expect(adapter.isWallpaperModeEnabled()).toBe(true);
      expect(console.log).toHaveBeenCalledWith('macOS wallpaper level set successfully');
    });

    it('should handle errors when setting wallpaper level', async () => {
      const error = new Error('Test error');
      mockWindow.setLevel.mockImplementation(() => {
        throw error;
      });

      await expect(adapter.setWallpaperLevel(mockWindow))
        .rejects.toThrow('Failed to set wallpaper level on macOS: Test error');
      
      expect(console.error).toHaveBeenCalledWith('Failed to set macOS wallpaper level:', error);
    });
  });

  describe('configureTaskbarBehavior', () => {
    it('should hide window from dock by default', async () => {
      await adapter.configureTaskbarBehavior(mockWindow);

      expect(mockWindow.setSkipTaskbar).toHaveBeenCalledWith(true);
      expect(console.log).toHaveBeenCalledWith('macOS dock visibility set to: false');
    });

    it('should show window in dock when requested', async () => {
      await adapter.configureTaskbarBehavior(mockWindow, true);

      expect(mockWindow.setSkipTaskbar).toHaveBeenCalledWith(false);
      expect(console.log).toHaveBeenCalledWith('macOS dock visibility set to: true');
    });

    it('should handle errors when configuring dock behavior', async () => {
      const error = new Error('Dock error');
      mockWindow.setSkipTaskbar.mockImplementation(() => {
        throw error;
      });

      await expect(adapter.configureTaskbarBehavior(mockWindow))
        .rejects.toThrow('Failed to configure dock behavior on macOS: Dock error');
    });
  });

  describe('handleDesktopIntegration', () => {
    it('should setup desktop integration successfully', async () => {
      await adapter.handleDesktopIntegration(mockWindow);

      expect(mockWindow.setVisibleOnAllWorkspaces).toHaveBeenCalledWith(true, { visibleOnFullScreen: true });
      expect(mockWindow.on).toHaveBeenCalledWith('move', expect.any(Function));
      expect(mockWindow.on).toHaveBeenCalledWith('resize', expect.any(Function));
      expect(mockWindow.on).toHaveBeenCalledWith('focus', expect.any(Function));
      expect(mockWindow.on).toHaveBeenCalledWith('show', expect.any(Function));
      expect(mockWindow.on).toHaveBeenCalledWith('enter-full-screen', expect.any(Function));
      expect(mockWindow.on).toHaveBeenCalledWith('app-command', expect.any(Function));
      expect(console.log).toHaveBeenCalledWith('macOS desktop integration configured');
    });

    it('should handle errors during desktop integration setup', async () => {
      const error = new Error('Integration error');
      mockWindow.setVisibleOnAllWorkspaces.mockImplementation(() => {
        throw error;
      });

      await expect(adapter.handleDesktopIntegration(mockWindow))
        .rejects.toThrow('Failed to configure desktop integration on macOS: Integration error');
    });
  });

  describe('getWallpaperWindowOptions', () => {
    it('should return correct macOS-specific window options', () => {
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
        closable: true,
        focusable: false,
        show: false,
        fullscreenable: false,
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
    it('should blur and reset level when focused in wallpaper mode', async () => {
      adapter.isWallpaperModeActive = true;

      await adapter.handleFocus(mockWindow, true);

      expect(mockWindow.blur).toHaveBeenCalled();
      expect(mockWindow.setLevel).toHaveBeenCalledWith(-1);
      expect(mockWindow.lower).toHaveBeenCalled();
    });

    it('should not blur window when not in wallpaper mode', async () => {
      adapter.isWallpaperModeActive = false;

      await adapter.handleFocus(mockWindow, true);

      expect(mockWindow.blur).not.toHaveBeenCalled();
      expect(mockWindow.setLevel).not.toHaveBeenCalled();
      expect(mockWindow.lower).not.toHaveBeenCalled();
    });

    it('should not blur window when focus is false', async () => {
      adapter.isWallpaperModeActive = true;

      await adapter.handleFocus(mockWindow, false);

      expect(mockWindow.blur).not.toHaveBeenCalled();
      expect(mockWindow.setLevel).not.toHaveBeenCalled();
      expect(mockWindow.lower).not.toHaveBeenCalled();
    });

    it('should handle errors during focus handling', async () => {
      adapter.isWallpaperModeActive = true;
      const error = new Error('Focus error');
      mockWindow.blur.mockImplementation(() => {
        throw error;
      });

      await expect(adapter.handleFocus(mockWindow, true))
        .rejects.toThrow('Failed to handle focus on macOS: Focus error');
    });
  });

  describe('window manipulation prevention', () => {
    let freshAdapter;
    
    beforeEach(() => {
      freshAdapter = new MacOSPlatformAdapter();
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
      freshAdapter = new MacOSPlatformAdapter();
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
      expect(mockWindow.setLevel).toHaveBeenCalledWith(-1);
      expect(mockWindow.lower).toHaveBeenCalled();

      jest.useRealTimers();
    });

    it('should handle show events to maintain wallpaper behavior', () => {
      // Get the show event handler
      const showHandler = mockWindow.on.mock.calls.find(call => call[0] === 'show')[1];

      showHandler();

      expect(mockWindow.setLevel).toHaveBeenCalledWith(-1);
      expect(mockWindow.lower).toHaveBeenCalled();
      expect(mockWindow.setAlwaysOnTop).toHaveBeenCalledWith(false);
    });
  });

  describe('mission control integration', () => {
    let freshAdapter;
    
    beforeEach(async () => {
      freshAdapter = new MacOSPlatformAdapter();
      freshAdapter.isWallpaperModeActive = true;
      await freshAdapter.handleDesktopIntegration(mockWindow);
    });

    it('should exit full screen when entering full screen in wallpaper mode', () => {
      // Get the enter-full-screen event handler
      const fullScreenHandler = mockWindow.on.mock.calls.find(call => call[0] === 'enter-full-screen')[1];

      fullScreenHandler();

      expect(mockWindow.setFullScreen).toHaveBeenCalledWith(false);
    });

    it('should prevent navigation commands in wallpaper mode', () => {
      // Get the app-command event handler
      const appCommandHandler = mockWindow.on.mock.calls.find(call => call[0] === 'app-command')[1];
      const mockEvent = { preventDefault: jest.fn() };

      appCommandHandler(mockEvent, 'browser-forward');

      expect(mockEvent.preventDefault).toHaveBeenCalled();
    });

    it('should not prevent non-navigation commands', () => {
      // Get the app-command event handler
      const appCommandHandler = mockWindow.on.mock.calls.find(call => call[0] === 'app-command')[1];
      const mockEvent = { preventDefault: jest.fn() };

      appCommandHandler(mockEvent, 'other-command');

      expect(mockEvent.preventDefault).not.toHaveBeenCalled();
    });
  });

  describe('setVisibleOnAllWorkspaces', () => {
    it('should set window visible on all workspaces', async () => {
      await adapter.setVisibleOnAllWorkspaces(mockWindow, true);

      expect(mockWindow.setVisibleOnAllWorkspaces).toHaveBeenCalledWith(true, { visibleOnFullScreen: true });
      expect(console.log).toHaveBeenCalledWith('macOS workspace visibility set to: true');
    });

    it('should handle errors when setting workspace visibility', async () => {
      const error = new Error('Workspace error');
      mockWindow.setVisibleOnAllWorkspaces.mockImplementation(() => {
        throw error;
      });

      await expect(adapter.setVisibleOnAllWorkspaces(mockWindow))
        .rejects.toThrow('Failed to set workspace visibility on macOS: Workspace error');
    });
  });

  describe('disableWallpaperMode', () => {
    it('should disable wallpaper mode and restore normal behavior', async () => {
      const freshAdapter = new MacOSPlatformAdapter();
      freshAdapter.isWallpaperModeActive = true;

      await freshAdapter.disableWallpaperMode(mockWindow);

      expect(freshAdapter.isWallpaperModeEnabled()).toBe(false);
      expect(mockWindow.setSkipTaskbar).toHaveBeenCalledWith(false);
      expect(mockWindow.setAlwaysOnTop).toHaveBeenCalledWith(false);
      expect(mockWindow.setLevel).toHaveBeenCalledWith(0);
      expect(mockWindow.setVisibleOnAllWorkspaces).toHaveBeenCalledWith(false);
      expect(console.log).toHaveBeenCalledWith('macOS wallpaper mode disabled');
    });

    it('should handle errors when disabling wallpaper mode', async () => {
      const freshAdapter = new MacOSPlatformAdapter();
      const error = new Error('Disable error');
      mockWindow.setSkipTaskbar.mockImplementation(() => {
        throw error;
      });

      await expect(freshAdapter.disableWallpaperMode(mockWindow))
        .rejects.toThrow('Failed to disable wallpaper mode on macOS: Disable error');
    });
  });

  describe('isWallpaperModeEnabled', () => {
    it('should return false initially', () => {
      const freshAdapter = new MacOSPlatformAdapter();
      expect(freshAdapter.isWallpaperModeEnabled()).toBe(false);
    });

    it('should return true after enabling wallpaper mode', async () => {
      const freshAdapter = new MacOSPlatformAdapter();
      await freshAdapter.setWallpaperLevel(mockWindow);
      expect(freshAdapter.isWallpaperModeEnabled()).toBe(true);
    });

    it('should return false after disabling wallpaper mode', async () => {
      const freshAdapter = new MacOSPlatformAdapter();
      await freshAdapter.setWallpaperLevel(mockWindow);
      await freshAdapter.disableWallpaperMode(mockWindow);
      expect(freshAdapter.isWallpaperModeEnabled()).toBe(false);
    });
  });
});