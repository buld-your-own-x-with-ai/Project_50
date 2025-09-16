const PlatformAdapter = require('../../src/platforms/PlatformAdapter');

describe('PlatformAdapter', () => {
  describe('constructor', () => {
    it('should throw error when instantiated directly', () => {
      expect(() => new PlatformAdapter()).toThrow('PlatformAdapter is an abstract class and cannot be instantiated directly');
    });
  });

  describe('abstract methods', () => {
    let adapter;

    beforeEach(() => {
      // Create a concrete implementation for testing
      class TestPlatformAdapter extends PlatformAdapter {
        constructor() {
          super();
        }
      }
      adapter = new TestPlatformAdapter();
    });

    it('should throw error for setWallpaperLevel when not implemented', async () => {
      const mockWindow = {};
      await expect(adapter.setWallpaperLevel(mockWindow)).rejects.toThrow('setWallpaperLevel method must be implemented by platform adapter');
    });

    it('should throw error for configureTaskbarBehavior when not implemented', async () => {
      const mockWindow = {};
      await expect(adapter.configureTaskbarBehavior(mockWindow)).rejects.toThrow('configureTaskbarBehavior method must be implemented by platform adapter');
    });

    it('should throw error for handleDesktopIntegration when not implemented', async () => {
      const mockWindow = {};
      await expect(adapter.handleDesktopIntegration(mockWindow)).rejects.toThrow('handleDesktopIntegration method must be implemented by platform adapter');
    });

    it('should throw error for getWallpaperWindowOptions when not implemented', () => {
      expect(() => adapter.getWallpaperWindowOptions()).toThrow('getWallpaperWindowOptions method must be implemented by platform adapter');
    });

    it('should throw error for handleFocus when not implemented', async () => {
      const mockWindow = {};
      await expect(adapter.handleFocus(mockWindow, true)).rejects.toThrow('handleFocus method must be implemented by platform adapter');
    });

    it('should throw error for getPlatformName when not implemented', () => {
      class TestAdapter extends PlatformAdapter {}
      expect(() => TestAdapter.getPlatformName()).toThrow('getPlatformName static method must be implemented by platform adapter');
    });
  });

  describe('concrete implementation', () => {
    let adapter;

    beforeEach(() => {
      // Create a fully implemented concrete class for testing
      class ConcretePlatformAdapter extends PlatformAdapter {
        async setWallpaperLevel(window) {
          return Promise.resolve();
        }

        async configureTaskbarBehavior(window, showInTaskbar = false) {
          return Promise.resolve();
        }

        async handleDesktopIntegration(window) {
          return Promise.resolve();
        }

        getWallpaperWindowOptions() {
          return {};
        }

        async handleFocus(window, focused) {
          return Promise.resolve();
        }

        static getPlatformName() {
          return 'test';
        }
      }
      adapter = new ConcretePlatformAdapter();
    });

    it('should allow instantiation of concrete implementation', () => {
      expect(adapter).toBeInstanceOf(PlatformAdapter);
    });

    it('should allow calling implemented methods', async () => {
      const mockWindow = {};
      
      await expect(adapter.setWallpaperLevel(mockWindow)).resolves.toBeUndefined();
      await expect(adapter.configureTaskbarBehavior(mockWindow)).resolves.toBeUndefined();
      await expect(adapter.handleDesktopIntegration(mockWindow)).resolves.toBeUndefined();
      expect(adapter.getWallpaperWindowOptions()).toEqual({});
      await expect(adapter.handleFocus(mockWindow, true)).resolves.toBeUndefined();
    });
  });
});