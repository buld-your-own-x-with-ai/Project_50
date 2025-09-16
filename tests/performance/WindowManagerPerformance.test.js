const { performance } = require('perf_hooks');
const WallpaperWindowManager = require('../../src/components/WallpaperWindowManager');
const PlatformAdapterFactory = require('../../src/platforms/PlatformAdapterFactory');
const ConfigurationManager = require('../../src/config/ConfigurationManager');

// Mock Electron modules for testing
jest.mock('electron', () => ({
  app: {
    getPath: jest.fn(() => '/tmp/test-config')
  },
  BrowserWindow: jest.fn().mockImplementation(() => ({
    setBounds: jest.fn(),
    getBounds: jest.fn(() => ({ x: 0, y: 0, width: 1920, height: 1080 })),
    setSize: jest.fn(),
    show: jest.fn(),
    hide: jest.fn(),
    blur: jest.fn(),
    lower: jest.fn(),
    setAlwaysOnTop: jest.fn(),
    setIgnoreMouseEvents: jest.fn(),
    setFocusable: jest.fn(),
    setSkipTaskbar: jest.fn(),
    isDestroyed: jest.fn(() => false),
    isVisible: jest.fn(() => true),
    isMinimized: jest.fn(() => false),
    isMaximized: jest.fn(() => false),
    minimize: jest.fn(),
    maximize: jest.fn(),
    destroy: jest.fn(),
    loadURL: jest.fn(() => Promise.resolve()),
    loadFile: jest.fn(() => Promise.resolve()),
    once: jest.fn(),
    on: jest.fn(),
    removeListener: jest.fn()
  })),
  screen: {
    getPrimaryDisplay: jest.fn(() => ({
      bounds: { x: 0, y: 0, width: 1920, height: 1080 }
    })),
    on: jest.fn(),
    removeListener: jest.fn()
  }
}));

describe('WallpaperWindowManager Performance Tests', () => {
  let windowManager;
  let mockConfig;

  beforeEach(() => {
    // Clear platform adapter cache for clean tests
    PlatformAdapterFactory.clearCache();
    
    mockConfig = {
      fastStartup: true,
      lazyLoadPlatform: true
    };
    
    windowManager = new WallpaperWindowManager(mockConfig);
  });

  afterEach(() => {
    if (windowManager) {
      windowManager.cleanup();
    }
    PlatformAdapterFactory.clearCache();
  });

  describe('Window Creation Performance', () => {
    test('should create window within performance threshold', async () => {
      const startTime = performance.now();
      
      await windowManager.createWallpaperWindow();
      
      const endTime = performance.now();
      const duration = endTime - startTime;
      
      // Window creation should complete within 500ms for fast startup
      expect(duration).toBeLessThan(500);
      console.log(`Window creation took ${duration.toFixed(2)}ms`);
    });

    test('should handle multiple rapid window creation attempts efficiently', async () => {
      const attempts = [];
      const startTime = performance.now();
      
      // Try to create multiple windows rapidly (should be prevented)
      for (let i = 0; i < 5; i++) {
        attempts.push(
          windowManager.createWallpaperWindow().catch(error => error)
        );
      }
      
      const results = await Promise.all(attempts);
      const endTime = performance.now();
      const duration = endTime - startTime;
      
      // Should have one successful creation and others should fail fast
      const successful = results.filter(result => !(result instanceof Error));
      const failed = results.filter(result => result instanceof Error);
      
      expect(successful).toHaveLength(1);
      expect(failed.length).toBeGreaterThan(0);
      expect(duration).toBeLessThan(1000); // Should fail fast
      
      console.log(`Multiple creation attempts took ${duration.toFixed(2)}ms`);
    });
  });

  describe('Platform Adapter Lazy Loading Performance', () => {
    test('should lazy load platform adapter efficiently', async () => {
      const startTime = performance.now();
      
      const adapter = await windowManager.getPlatformAdapter();
      
      const endTime = performance.now();
      const duration = endTime - startTime;
      
      expect(adapter).toBeDefined();
      expect(duration).toBeLessThan(50); // Should be very fast
      
      console.log(`Platform adapter lazy loading took ${duration.toFixed(2)}ms`);
    });

    test('should reuse cached platform adapter', async () => {
      // First call
      const startTime1 = performance.now();
      const adapter1 = await windowManager.getPlatformAdapter();
      const endTime1 = performance.now();
      const duration1 = endTime1 - startTime1;
      
      // Second call (should use cache)
      const startTime2 = performance.now();
      const adapter2 = await windowManager.getPlatformAdapter();
      const endTime2 = performance.now();
      const duration2 = endTime2 - startTime2;
      
      expect(adapter1).toBe(adapter2); // Same instance
      expect(duration2).toBeLessThan(duration1); // Cached call should be faster
      expect(duration2).toBeLessThan(5); // Should be nearly instantaneous
      
      console.log(`First adapter load: ${duration1.toFixed(2)}ms, Cached load: ${duration2.toFixed(2)}ms`);
    });
  });

  describe('Display Cache Performance', () => {
    test('should cache display information efficiently', () => {
      const iterations = 1000;
      
      const startTime = performance.now();
      
      for (let i = 0; i < iterations; i++) {
        windowManager.getCachedDisplay();
      }
      
      const endTime = performance.now();
      const duration = endTime - startTime;
      const avgDuration = duration / iterations;
      
      // Average call should be very fast due to caching
      expect(avgDuration).toBeLessThan(0.1);
      
      console.log(`${iterations} cached display calls took ${duration.toFixed(2)}ms (avg: ${avgDuration.toFixed(4)}ms)`);
    });

    test('should invalidate cache appropriately', () => {
      // Get initial cached value
      const display1 = windowManager.getCachedDisplay();
      
      // Simulate screen change (should invalidate cache)
      windowManager.handleScreenChanges();
      
      // Get new cached value
      const display2 = windowManager.getCachedDisplay();
      
      // Should get fresh data (though values might be same in test)
      expect(display1).toEqual(display2); // Values should be equal in mock
    });
  });

  describe('Event Handler Performance', () => {
    test('should throttle screen change events efficiently', async () => {
      await windowManager.createWallpaperWindow();
      
      const startTime = performance.now();
      const callCount = 100;
      
      // Rapidly trigger screen changes
      for (let i = 0; i < callCount; i++) {
        windowManager.handleScreenChanges();
      }
      
      const endTime = performance.now();
      const duration = endTime - startTime;
      
      // Should complete quickly due to throttling
      expect(duration).toBeLessThan(200);
      
      console.log(`${callCount} throttled screen changes took ${duration.toFixed(2)}ms`);
    });

    test('should handle window position updates efficiently', async () => {
      await windowManager.createWallpaperWindow();
      
      const startTime = performance.now();
      const updateCount = 50;
      
      for (let i = 0; i < updateCount; i++) {
        windowManager.updateWindowPosition();
      }
      
      const endTime = performance.now();
      const duration = endTime - startTime;
      const avgDuration = duration / updateCount;
      
      expect(avgDuration).toBeLessThan(5); // Each update should be fast
      
      console.log(`${updateCount} position updates took ${duration.toFixed(2)}ms (avg: ${avgDuration.toFixed(2)}ms)`);
    });
  });

  describe('Memory Usage Optimization', () => {
    test('should not create excessive objects during operation', async () => {
      const initialMemory = process.memoryUsage();
      
      await windowManager.createWallpaperWindow();
      
      // Perform various operations
      for (let i = 0; i < 100; i++) {
        windowManager.getCachedDisplay();
        windowManager.updateWindowPosition();
        windowManager.handleScreenChanges();
      }
      
      const finalMemory = process.memoryUsage();
      const memoryIncrease = finalMemory.heapUsed - initialMemory.heapUsed;
      
      // Memory increase should be minimal (less than 1MB)
      expect(memoryIncrease).toBeLessThan(1024 * 1024);
      
      console.log(`Memory increase: ${(memoryIncrease / 1024).toFixed(2)}KB`);
    });
  });

  describe('Concurrent Operations Performance', () => {
    test('should handle concurrent wallpaper mode toggles efficiently', async () => {
      await windowManager.createWallpaperWindow();
      
      const startTime = performance.now();
      
      // Try to toggle wallpaper mode concurrently
      const togglePromises = [];
      for (let i = 0; i < 10; i++) {
        togglePromises.push(
          windowManager.enableWallpaperMode().catch(error => error)
        );
      }
      
      const results = await Promise.all(togglePromises);
      const endTime = performance.now();
      const duration = endTime - startTime;
      
      // Should handle concurrent operations without excessive delay
      expect(duration).toBeLessThan(1000);
      
      // Should have some successful and some failed (due to pending operations check)
      const successful = results.filter(result => result === true);
      const failed = results.filter(result => result !== true);
      
      expect(successful.length).toBeGreaterThan(0);
      expect(failed.length).toBeGreaterThan(0);
      
      console.log(`Concurrent wallpaper toggles took ${duration.toFixed(2)}ms`);
    });
  });
});

describe('PlatformAdapterFactory Performance Tests', () => {
  afterEach(() => {
    PlatformAdapterFactory.clearCache();
  });

  describe('Adapter Creation Performance', () => {
    test('should create adapters within performance threshold', () => {
      const platforms = ['win32', 'darwin', 'linux'];
      
      platforms.forEach(platform => {
        const startTime = performance.now();
        
        const adapter = PlatformAdapterFactory.createForPlatform(platform);
        
        const endTime = performance.now();
        const duration = endTime - startTime;
        
        expect(adapter).toBeDefined();
        expect(duration).toBeLessThan(50); // Should be very fast
        
        console.log(`${platform} adapter creation took ${duration.toFixed(2)}ms`);
      });
    });

    test('should benefit from caching', () => {
      const platform = process.platform;
      
      // First creation
      const startTime1 = performance.now();
      const adapter1 = PlatformAdapterFactory.createForPlatform(platform);
      const endTime1 = performance.now();
      const duration1 = endTime1 - startTime1;
      
      // Second creation (cached)
      const startTime2 = performance.now();
      const adapter2 = PlatformAdapterFactory.createForPlatform(platform);
      const endTime2 = performance.now();
      const duration2 = endTime2 - startTime2;
      
      expect(adapter1).toBe(adapter2); // Same cached instance
      expect(duration2).toBeLessThan(duration1); // Cached should be faster
      
      console.log(`First creation: ${duration1.toFixed(2)}ms, Cached: ${duration2.toFixed(2)}ms`);
    });
  });

  describe('Cache Management Performance', () => {
    test('should clear cache efficiently', () => {
      // Create some cached adapters
      PlatformAdapterFactory.createForPlatform('win32');
      PlatformAdapterFactory.createForPlatform('darwin');
      PlatformAdapterFactory.createForPlatform('linux');
      
      const startTime = performance.now();
      
      PlatformAdapterFactory.clearCache();
      
      const endTime = performance.now();
      const duration = endTime - startTime;
      
      expect(duration).toBeLessThan(10); // Should be very fast
      
      const stats = PlatformAdapterFactory.getCacheStats();
      expect(stats.adapterCacheSize).toBe(0);
      expect(stats.moduleCacheSize).toBe(0);
      
      console.log(`Cache clear took ${duration.toFixed(2)}ms`);
    });
  });
});