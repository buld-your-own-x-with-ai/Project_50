const { PlatformAdapter, PlatformDetector, PlatformAdapterFactory } = require('../../src/platforms');
const WindowsPlatformAdapter = require('../../src/platforms/WindowsPlatformAdapter');
const MacOSPlatformAdapter = require('../../src/platforms/MacOSPlatformAdapter');
const LinuxPlatformAdapter = require('../../src/platforms/LinuxPlatformAdapter');

describe('Platform Integration Tests', () => {
  describe('Platform Adapter Factory Integration', () => {
    it('should create correct adapter instances for all supported platforms', () => {
      const windowsAdapter = PlatformAdapterFactory.createForPlatform('win32');
      const macosAdapter = PlatformAdapterFactory.createForPlatform('darwin');
      const linuxAdapter = PlatformAdapterFactory.createForPlatform('linux');

      expect(windowsAdapter).toBeInstanceOf(WindowsPlatformAdapter);
      expect(windowsAdapter).toBeInstanceOf(PlatformAdapter);
      expect(WindowsPlatformAdapter.getPlatformName()).toBe('win32');

      expect(macosAdapter).toBeInstanceOf(MacOSPlatformAdapter);
      expect(macosAdapter).toBeInstanceOf(PlatformAdapter);
      expect(MacOSPlatformAdapter.getPlatformName()).toBe('darwin');

      expect(linuxAdapter).toBeInstanceOf(LinuxPlatformAdapter);
      expect(linuxAdapter).toBeInstanceOf(PlatformAdapter);
      expect(LinuxPlatformAdapter.getPlatformName()).toBe('linux');
    });

    it('should have all adapters implement required methods', () => {
      const adapters = [
        PlatformAdapterFactory.createForPlatform('win32'),
        PlatformAdapterFactory.createForPlatform('darwin'),
        PlatformAdapterFactory.createForPlatform('linux')
      ];

      adapters.forEach(adapter => {
        expect(typeof adapter.setWallpaperLevel).toBe('function');
        expect(typeof adapter.configureTaskbarBehavior).toBe('function');
        expect(typeof adapter.handleDesktopIntegration).toBe('function');
        expect(typeof adapter.getWallpaperWindowOptions).toBe('function');
        expect(typeof adapter.handleFocus).toBe('function');
        expect(typeof adapter.isWallpaperModeEnabled).toBe('function');
        expect(typeof adapter.disableWallpaperMode).toBe('function');
      });
    });

    it('should return consistent platform names', () => {
      expect(WindowsPlatformAdapter.getPlatformName()).toBe('win32');
      expect(MacOSPlatformAdapter.getPlatformName()).toBe('darwin');
      expect(LinuxPlatformAdapter.getPlatformName()).toBe('linux');
    });

    it('should have platform detector work with supported platforms', () => {
      const supportedPlatforms = PlatformAdapterFactory.getSupportedPlatforms();
      
      supportedPlatforms.forEach(platform => {
        expect(PlatformAdapterFactory.isPlatformSupported(platform)).toBe(true);
        expect(() => PlatformAdapterFactory.createForPlatform(platform)).not.toThrow();
      });
    });
  });

  describe('Platform Adapter Interface Compliance', () => {
    let mockWindow;

    beforeEach(() => {
      mockWindow = {
        setAlwaysOnTop: jest.fn(),
        lower: jest.fn(),
        blur: jest.fn(),
        setSkipTaskbar: jest.fn(),
        setLevel: jest.fn(),
        setVisibleOnAllWorkspaces: jest.fn(),
        setPosition: jest.fn(),
        setSize: jest.fn(),
        setType: jest.fn(),
        setFullScreen: jest.fn(),
        on: jest.fn(),
        removeAllListeners: jest.fn()
      };
    });

    it('should have all adapters return window options', () => {
      const adapters = [
        PlatformAdapterFactory.createForPlatform('win32'),
        PlatformAdapterFactory.createForPlatform('darwin'),
        PlatformAdapterFactory.createForPlatform('linux')
      ];

      adapters.forEach(adapter => {
        const options = adapter.getWallpaperWindowOptions();
        
        expect(typeof options).toBe('object');
        expect(options.frame).toBe(false);
        expect(options.transparent).toBe(true);
        expect(options.alwaysOnTop).toBe(false);
        expect(options.skipTaskbar).toBe(true);
        expect(options.show).toBe(false);
        expect(typeof options.webPreferences).toBe('object');
      });
    });

    it('should have all adapters handle wallpaper mode state correctly', async () => {
      const adapters = [
        PlatformAdapterFactory.createForPlatform('win32'),
        PlatformAdapterFactory.createForPlatform('darwin'),
        PlatformAdapterFactory.createForPlatform('linux')
      ];

      for (const adapter of adapters) {
        // Initially disabled
        expect(adapter.isWallpaperModeEnabled()).toBe(false);

        // Enable wallpaper mode
        await adapter.setWallpaperLevel(mockWindow);
        expect(adapter.isWallpaperModeEnabled()).toBe(true);

        // Disable wallpaper mode
        await adapter.disableWallpaperMode(mockWindow);
        expect(adapter.isWallpaperModeEnabled()).toBe(false);
      }
    });
  });
});