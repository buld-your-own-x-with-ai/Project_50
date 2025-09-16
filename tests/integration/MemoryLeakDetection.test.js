const WallpaperWindowManager = require('../../src/components/WallpaperWindowManager');
const PlatformAdapterFactory = require('../../src/platforms/PlatformAdapterFactory');
const { EventEmitter } = require('events');

// Mock Electron modules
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
    removeListener: jest.fn(),
    eventNames: jest.fn(() => ['ready-to-show', 'closed', 'move', 'resize', 'focus']),
    listenerCount: jest.fn(() => 1)
  })),
  screen: {
    getPrimaryDisplay: jest.fn(() => ({
      bounds: { x: 0, y: 0, width: 1920, height: 1080 }
    })),
    on: jest.fn(),
    removeListener: jest.fn(),
    eventNames: jest.fn(() => ['display-added', 'display-removed', 'display-metrics-changed']),
    listenerCount: jest.fn(() => 1)
  }
}));

describe('Memory Leak Detection Integration Tests', () => {
  let windowManager;

  beforeEach(() => {
    // Clear platform adapter cache
    PlatformAdapterFactory.clearCache();
    
    windowManager = new WallpaperWindowManager({
      fastStartup: true,
      lazyLoadPlatform: true
    });
  });

  afterEach(() => {
    if (windowManager) {
      windowManager.cleanup();
    }
    PlatformAdapterFactory.clearCache();
  });

  describe('Event Listener Leak Detection', () => {
    test('should track and cleanup event listeners properly', async () => {
      await windowManager.createWallpaperWindow();
      
      // Get initial listener count
      const initialListeners = windowManager._eventListeners.size;
      
      // Simulate multiple operations that might add listeners
      for (let i = 0; i < 10; i++) {
        windowManager.handleScreenChanges();
        windowManager.updateWindowPosition();
      }
      
      // Listener count should not grow excessively
      const currentListeners = windowManager._eventListeners.size;
      expect(currentListeners).toBe(initialListeners);
      
      // Cleanup should remove all listeners
      windowManager.cleanup();
      expect(windowManager._eventListeners.size).toBe(0);
    });

    test('should detect excessive event listeners', async () => {
      await windowManager.createWallpaperWindow();
      
      // Create an emitter with many listeners
      const testEmitter = new EventEmitter();
      for (let i = 0; i < 60; i++) {
        testEmitter.on(`event${i}`, () => {});
      }
      
      // Track the emitter
      windowManager.resourceMonitor.trackEventListeners('testEmitter', testEmitter);
      
      // Should generate warning
      const warnings = windowManager.getResourceWarnings();
      expect(warnings.some(w => w.type === 'excessive_listeners')).toBe(true);
    });

    test('should prevent listener accumulation during repeated operations', async () => {
      await windowManager.createWallpaperWindow();
      
      const initialMemory = process.memoryUsage().heapUsed;
      
      // Perform many operations that could accumulate listeners
      for (let i = 0; i < 100; i++) {
        windowManager.setupScreenChangeDetection();
        windowManager.handleScreenChanges();
        
        // Simulate cleanup and re-setup
        if (i % 10 === 0) {
          windowManager.cleanup();
          windowManager = new WallpaperWindowManager({
            fastStartup: true,
            lazyLoadPlatform: true
          });
          await windowManager.createWallpaperWindow();
        }
      }
      
      const finalMemory = process.memoryUsage().heapUsed;
      const memoryIncrease = finalMemory - initialMemory;
      
      // Memory increase should be reasonable (less than 5MB)
      expect(memoryIncrease).toBeLessThan(5 * 1024 * 1024);
    });
  });

  describe('Platform Adapter Cache Management', () => {
    test('should not accumulate platform adapters in memory', async () => {
      const initialCacheStats = PlatformAdapterFactory.getCacheStats();
      
      // Create multiple window managers
      const managers = [];
      for (let i = 0; i < 10; i++) {
        const manager = new WallpaperWindowManager();
        await manager.createWallpaperWindow();
        managers.push(manager);
      }
      
      const midCacheStats = PlatformAdapterFactory.getCacheStats();
      
      // Should reuse cached adapters, not create new ones for each manager
      expect(midCacheStats.adapterCacheSize).toBeLessThanOrEqual(3); // Max 3 platforms
      
      // Cleanup all managers
      managers.forEach(manager => manager.cleanup());
      
      // Cache should be cleared
      const finalCacheStats = PlatformAdapterFactory.getCacheStats();
      expect(finalCacheStats.adapterCacheSize).toBe(0);
    });

    test('should handle platform adapter cleanup correctly', async () => {
      await windowManager.createWallpaperWindow();
      
      // Get platform adapter (should be cached)
      const adapter1 = await windowManager.getPlatformAdapter();
      const adapter2 = await windowManager.getPlatformAdapter();
      
      expect(adapter1).toBe(adapter2); // Should be same cached instance
      
      // Cleanup should clear cache
      windowManager.cleanup();
      
      const cacheStats = PlatformAdapterFactory.getCacheStats();
      expect(cacheStats.adapterCacheSize).toBe(0);
    });
  });

  describe('Resource Monitor Memory Management', () => {
    test('should limit resource history size', async () => {
      await windowManager.createWallpaperWindow();
      
      const resourceMonitor = windowManager.resourceMonitor;
      
      // Collect many metrics
      for (let i = 0; i < 150; i++) {
        resourceMonitor.collectMetrics();
      }
      
      // History should be limited
      expect(resourceMonitor.memoryHistory.length).toBeLessThanOrEqual(100);
      expect(resourceMonitor.cpuHistory.length).toBeLessThanOrEqual(100);
    });

    test('should cleanup resource monitor properly', async () => {
      await windowManager.createWallpaperWindow();
      
      const resourceMonitor = windowManager.resourceMonitor;
      
      // Start monitoring and collect some data
      resourceMonitor.startMonitoring();
      resourceMonitor.collectMetrics();
      
      expect(resourceMonitor.isMonitoring).toBe(true);
      expect(resourceMonitor.memoryHistory.length).toBeGreaterThan(0);
      
      // Cleanup should stop monitoring and clear data
      windowManager.cleanup();
      
      expect(resourceMonitor.isMonitoring).toBe(false);
      expect(resourceMonitor.memoryHistory.length).toBe(0);
    });

    test('should detect potential memory leaks', async () => {
      await windowManager.createWallpaperWindow();
      
      const resourceMonitor = windowManager.resourceMonitor;
      
      // Mock increasing memory usage
      const originalMemoryUsage = process.memoryUsage;
      let mockHeapUsed = 50 * 1024 * 1024; // Start at 50MB
      
      process.memoryUsage = jest.fn(() => ({
        heapUsed: mockHeapUsed,
        heapTotal: mockHeapUsed + 20 * 1024 * 1024,
        external: 1024 * 1024,
        rss: mockHeapUsed + 10 * 1024 * 1024,
        arrayBuffers: 0
      }));
      
      // Collect metrics with increasing memory
      for (let i = 0; i < 10; i++) {
        resourceMonitor.collectMetrics();
        mockHeapUsed += 5 * 1024 * 1024; // Increase by 5MB each time
        
        // Small delay to simulate time passing
        await new Promise(resolve => setTimeout(resolve, 10));
      }
      
      const warnings = resourceMonitor.getWarnings();
      const memoryLeakWarnings = warnings.filter(w => w.type === 'memory_leak');
      
      // Should detect rapid memory growth
      expect(memoryLeakWarnings.length).toBeGreaterThan(0);
      
      process.memoryUsage = originalMemoryUsage;
    });
  });

  describe('Cleanup Task Management', () => {
    test('should execute all cleanup tasks', async () => {
      await windowManager.createWallpaperWindow();
      
      const cleanupTasks = [];
      const taskResults = [];
      
      // Add multiple cleanup tasks
      for (let i = 0; i < 5; i++) {
        const task = jest.fn(() => {
          taskResults.push(`task${i}`);
        });
        cleanupTasks.push(task);
        windowManager.addCleanupTask(task);
      }
      
      // Cleanup should execute all tasks
      windowManager.cleanup();
      
      cleanupTasks.forEach(task => {
        expect(task).toHaveBeenCalled();
      });
      
      expect(taskResults).toHaveLength(5);
    });

    test('should handle cleanup task errors gracefully', async () => {
      await windowManager.createWallpaperWindow();
      
      const consoleSpy = jest.spyOn(console, 'error').mockImplementation();
      
      // Add a failing cleanup task
      windowManager.addCleanupTask(() => {
        throw new Error('Cleanup task error');
      });
      
      // Add a successful cleanup task
      const successTask = jest.fn();
      windowManager.addCleanupTask(successTask);
      
      // Cleanup should handle errors and continue
      windowManager.cleanup();
      
      expect(consoleSpy).toHaveBeenCalledWith('Error executing cleanup task:', expect.any(Error));
      expect(successTask).toHaveBeenCalled();
      
      consoleSpy.mockRestore();
    });
  });

  describe('Memory Usage Optimization', () => {
    test('should maintain reasonable memory usage during extended operation', async () => {
      await windowManager.createWallpaperWindow();
      
      const initialMemory = process.memoryUsage().heapUsed;
      
      // Simulate extended operation
      for (let i = 0; i < 1000; i++) {
        windowManager.getCachedDisplay();
        windowManager.updateWindowPosition();
        windowManager.handleScreenChanges();
        
        // Periodic resource collection
        if (i % 100 === 0) {
          windowManager.resourceMonitor.collectMetrics();
        }
      }
      
      const finalMemory = process.memoryUsage().heapUsed;
      const memoryIncrease = finalMemory - initialMemory;
      
      // Memory increase should be minimal (less than 2MB)
      expect(memoryIncrease).toBeLessThan(2 * 1024 * 1024);
    });

    test('should force garbage collection when memory is high', async () => {
      await windowManager.createWallpaperWindow();
      
      // Mock global.gc
      const originalGc = global.gc;
      global.gc = jest.fn();
      
      // Mock high memory usage
      const originalMemoryUsage = process.memoryUsage;
      process.memoryUsage = jest.fn(() => ({
        heapUsed: 200 * 1024 * 1024, // 200MB (high usage)
        heapTotal: 250 * 1024 * 1024,
        external: 10 * 1024 * 1024,
        rss: 220 * 1024 * 1024,
        arrayBuffers: 0
      }));
      
      // Trigger resource monitoring
      windowManager.resourceMonitor.collectMetrics();
      
      // Should trigger garbage collection
      expect(global.gc).toHaveBeenCalled();
      
      global.gc = originalGc;
      process.memoryUsage = originalMemoryUsage;
    });
  });
});