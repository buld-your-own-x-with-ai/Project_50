const ResourceMonitor = require('../../src/utils/ResourceMonitor');
const { EventEmitter } = require('events');

describe('ResourceMonitor', () => {
  let resourceMonitor;

  beforeEach(() => {
    resourceMonitor = new ResourceMonitor({
      monitoringInterval: 100, // Fast interval for testing
      memoryThreshold: 50 * 1024 * 1024, // 50MB for testing
      enableAutoCleanup: true,
      maxHistorySize: 10
    });
  });

  afterEach(() => {
    if (resourceMonitor) {
      resourceMonitor.cleanup();
    }
  });

  describe('Basic Functionality', () => {
    test('should initialize with default options', () => {
      const monitor = new ResourceMonitor();
      expect(monitor.options.monitoringInterval).toBe(30000);
      expect(monitor.options.memoryThreshold).toBe(100 * 1024 * 1024);
      expect(monitor.options.enableAutoCleanup).toBe(true);
      monitor.cleanup();
    });

    test('should start and stop monitoring', () => {
      expect(resourceMonitor.isMonitoring).toBe(false);
      
      resourceMonitor.startMonitoring();
      expect(resourceMonitor.isMonitoring).toBe(true);
      
      resourceMonitor.stopMonitoring();
      expect(resourceMonitor.isMonitoring).toBe(false);
    });

    test('should not start monitoring twice', () => {
      const consoleSpy = jest.spyOn(console, 'log').mockImplementation();
      
      resourceMonitor.startMonitoring();
      resourceMonitor.startMonitoring();
      
      expect(consoleSpy).toHaveBeenCalledWith('Resource monitoring already started');
      
      consoleSpy.mockRestore();
    });
  });

  describe('Metrics Collection', () => {
    test('should collect memory metrics', () => {
      resourceMonitor.collectMetrics();
      
      expect(resourceMonitor.memoryHistory).toHaveLength(1);
      expect(resourceMonitor.cpuHistory).toHaveLength(1);
      
      const memoryMetric = resourceMonitor.memoryHistory[0];
      expect(memoryMetric).toHaveProperty('timestamp');
      expect(memoryMetric).toHaveProperty('heapUsed');
      expect(memoryMetric).toHaveProperty('heapTotal');
      expect(memoryMetric).toHaveProperty('rss');
    });

    test('should trim history to prevent unbounded growth', () => {
      // Collect more metrics than maxHistorySize
      for (let i = 0; i < 15; i++) {
        resourceMonitor.collectMetrics();
      }
      
      expect(resourceMonitor.memoryHistory.length).toBeLessThanOrEqual(10);
      expect(resourceMonitor.cpuHistory.length).toBeLessThanOrEqual(10);
    });

    test('should handle errors during metrics collection gracefully', () => {
      const consoleSpy = jest.spyOn(console, 'error').mockImplementation();
      
      // Mock process.memoryUsage to throw an error
      const originalMemoryUsage = process.memoryUsage;
      process.memoryUsage = jest.fn(() => {
        throw new Error('Test error');
      });
      
      resourceMonitor.collectMetrics();
      
      expect(consoleSpy).toHaveBeenCalledWith('Error collecting resource metrics:', expect.any(Error));
      
      // Restore
      process.memoryUsage = originalMemoryUsage;
      consoleSpy.mockRestore();
    });
  });

  describe('Event Listener Tracking', () => {
    test('should track event listeners', () => {
      const emitter = new EventEmitter();
      emitter.on('test1', () => {});
      emitter.on('test1', () => {});
      emitter.on('test2', () => {});
      
      resourceMonitor.trackEventListeners('testEmitter', emitter);
      
      const tracked = resourceMonitor.eventListenerCounts.get('testEmitter');
      expect(tracked.totalListeners).toBe(3);
      expect(tracked.eventCount).toBe(2);
    });

    test('should warn about excessive listeners', () => {
      const emitter = new EventEmitter();
      
      // Add many listeners
      for (let i = 0; i < 60; i++) {
        emitter.on(`event${i}`, () => {});
      }
      
      resourceMonitor.trackEventListeners('excessiveEmitter', emitter);
      
      const warnings = resourceMonitor.getWarnings();
      expect(warnings.some(w => w.type === 'excessive_listeners')).toBe(true);
    });

    test('should handle invalid emitters gracefully', () => {
      const consoleSpy = jest.spyOn(console, 'error').mockImplementation();
      
      resourceMonitor.trackEventListeners('invalid', null);
      resourceMonitor.trackEventListeners('invalid2', {});
      
      // Should not throw errors
      expect(consoleSpy).not.toHaveBeenCalled();
      
      consoleSpy.mockRestore();
    });
  });

  describe('Warning System', () => {
    test('should detect memory threshold warnings', () => {
      // Mock high memory usage
      const originalMemoryUsage = process.memoryUsage;
      process.memoryUsage = jest.fn(() => ({
        heapUsed: 60 * 1024 * 1024, // 60MB (above 50MB threshold)
        heapTotal: 80 * 1024 * 1024,
        external: 1024 * 1024,
        rss: 70 * 1024 * 1024,
        arrayBuffers: 0
      }));
      
      resourceMonitor.collectMetrics();
      
      const warnings = resourceMonitor.getWarnings();
      expect(warnings.some(w => w.type === 'memory_threshold')).toBe(true);
      
      process.memoryUsage = originalMemoryUsage;
    });

    test('should not create duplicate warnings within time window', () => {
      // Mock high memory usage
      const originalMemoryUsage = process.memoryUsage;
      process.memoryUsage = jest.fn(() => ({
        heapUsed: 60 * 1024 * 1024,
        heapTotal: 80 * 1024 * 1024,
        external: 1024 * 1024,
        rss: 70 * 1024 * 1024,
        arrayBuffers: 0
      }));
      
      resourceMonitor.collectMetrics();
      resourceMonitor.collectMetrics();
      
      const warnings = resourceMonitor.getWarnings();
      const memoryWarnings = warnings.filter(w => w.type === 'memory_threshold');
      expect(memoryWarnings).toHaveLength(1);
      
      process.memoryUsage = originalMemoryUsage;
    });

    test('should clear warnings', () => {
      resourceMonitor.addWarning('test_warning', {
        message: 'Test warning',
        timestamp: Date.now()
      });
      
      expect(resourceMonitor.getWarnings()).toHaveLength(1);
      
      resourceMonitor.clearWarnings();
      expect(resourceMonitor.getWarnings()).toHaveLength(0);
    });
  });

  describe('Auto Cleanup', () => {
    test('should perform garbage collection when memory is high', () => {
      // Mock global.gc
      const originalGc = global.gc;
      global.gc = jest.fn();
      
      // Mock high memory usage (85% of threshold = 42.5MB for 50MB threshold)
      const memoryMetric = {
        heapUsed: 42.5 * 1024 * 1024, // 42.5MB (85% of 50MB threshold)
        timestamp: Date.now()
      };
      
      resourceMonitor.performAutoCleanup(memoryMetric);
      
      expect(global.gc).toHaveBeenCalled();
      
      global.gc = originalGc;
    });

    test('should handle garbage collection errors gracefully', () => {
      const consoleSpy = jest.spyOn(console, 'error').mockImplementation();
      
      // Mock global.gc to throw error
      const originalGc = global.gc;
      global.gc = jest.fn(() => {
        throw new Error('GC error');
      });
      
      const memoryMetric = {
        heapUsed: 42.5 * 1024 * 1024, // 42.5MB (85% of 50MB threshold)
        timestamp: Date.now()
      };
      
      resourceMonitor.performAutoCleanup(memoryMetric);
      
      expect(consoleSpy).toHaveBeenCalledWith('Failed to perform garbage collection:', expect.any(Error));
      
      global.gc = originalGc;
      consoleSpy.mockRestore();
    });
  });

  describe('Statistics and Reporting', () => {
    test('should get current usage', () => {
      const usage = resourceMonitor.getCurrentUsage();
      
      expect(usage).toHaveProperty('memory');
      expect(usage).toHaveProperty('uptime');
      expect(usage).toHaveProperty('eventListeners');
      expect(usage).toHaveProperty('warnings');
      expect(usage).toHaveProperty('isMonitoring');
      
      expect(usage.memory).toHaveProperty('heapUsed');
      expect(usage.memory).toHaveProperty('heapUsedMB');
      expect(usage.uptime).toHaveProperty('formatted');
    });

    test('should get memory statistics', () => {
      // Collect some metrics first
      for (let i = 0; i < 5; i++) {
        resourceMonitor.collectMetrics();
      }
      
      const stats = resourceMonitor.getMemoryStats();
      
      expect(stats).toHaveProperty('heapUsed');
      expect(stats).toHaveProperty('heapTotal');
      expect(stats).toHaveProperty('samples');
      expect(stats.samples).toBe(5);
      
      expect(stats.heapUsed).toHaveProperty('current');
      expect(stats.heapUsed).toHaveProperty('min');
      expect(stats.heapUsed).toHaveProperty('max');
      expect(stats.heapUsed).toHaveProperty('average');
    });

    test('should return null for memory stats when no data', () => {
      const stats = resourceMonitor.getMemoryStats();
      expect(stats).toBeNull();
    });

    test('should generate report', () => {
      resourceMonitor.collectMetrics();
      
      const report = resourceMonitor.generateReport();
      
      expect(report).toContain('Resource Usage Report');
      expect(report).toContain('Current Usage');
      expect(report).toContain('Heap Used');
      expect(report).toContain('Uptime');
    });

    test('should export data', () => {
      resourceMonitor.collectMetrics();
      
      const data = resourceMonitor.exportData();
      
      expect(data).toHaveProperty('startTime');
      expect(data).toHaveProperty('currentUsage');
      expect(data).toHaveProperty('memoryHistory');
      expect(data).toHaveProperty('cpuHistory');
      expect(data).toHaveProperty('warnings');
      expect(data).toHaveProperty('exportedAt');
    });
  });

  describe('Cleanup', () => {
    test('should cleanup all resources', () => {
      resourceMonitor.startMonitoring();
      resourceMonitor.collectMetrics();
      
      expect(resourceMonitor.isMonitoring).toBe(true);
      expect(resourceMonitor.memoryHistory.length).toBeGreaterThan(0);
      
      resourceMonitor.cleanup();
      
      expect(resourceMonitor.isMonitoring).toBe(false);
      expect(resourceMonitor.memoryHistory).toHaveLength(0);
      expect(resourceMonitor.cpuHistory).toHaveLength(0);
      expect(resourceMonitor.eventListenerCounts.size).toBe(0);
      expect(resourceMonitor.resourceWarnings).toHaveLength(0);
    });
  });
});