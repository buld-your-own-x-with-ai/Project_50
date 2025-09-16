const { performance } = require('perf_hooks');

/**
 * ResourceMonitor provides memory and resource usage monitoring and reporting
 * Helps detect memory leaks and optimize resource usage
 */
class ResourceMonitor {
  constructor(options = {}) {
    this.options = {
      monitoringInterval: options.monitoringInterval || 30000, // 30 seconds
      memoryThreshold: options.memoryThreshold || 100 * 1024 * 1024, // 100MB
      enableAutoCleanup: options.enableAutoCleanup !== false, // Default true
      maxHistorySize: options.maxHistorySize || 100,
      ...options
    };

    this.isMonitoring = false;
    this.monitoringInterval = null;
    this.memoryHistory = [];
    this.cpuHistory = [];
    this.eventListenerCounts = new Map();
    this.resourceWarnings = [];
    this.startTime = Date.now();
    this.lastCpuUsage = null;

    // Bind methods
    this.collectMetrics = this.collectMetrics.bind(this);
    this.cleanup = this.cleanup.bind(this);
  }

  /**
   * Start monitoring resource usage
   */
  startMonitoring() {
    if (this.isMonitoring) {
      console.log('Resource monitoring already started');
      return;
    }

    this.isMonitoring = true;
    this.startTime = Date.now();
    
    // Collect initial metrics
    this.collectMetrics();

    // Set up periodic monitoring
    this.monitoringInterval = setInterval(
      this.collectMetrics,
      this.options.monitoringInterval
    );

    console.log(`Resource monitoring started (interval: ${this.options.monitoringInterval}ms)`);
  }

  /**
   * Stop monitoring resource usage
   */
  stopMonitoring() {
    if (!this.isMonitoring) {
      return;
    }

    this.isMonitoring = false;
    
    if (this.monitoringInterval) {
      clearInterval(this.monitoringInterval);
      this.monitoringInterval = null;
    }

    console.log('Resource monitoring stopped');
  }

  /**
   * Collect current resource metrics
   */
  collectMetrics() {
    try {
      const timestamp = Date.now();
      const memoryUsage = process.memoryUsage();
      const cpuUsage = process.cpuUsage(this.lastCpuUsage);
      
      // Store memory metrics
      const memoryMetric = {
        timestamp,
        heapUsed: memoryUsage.heapUsed,
        heapTotal: memoryUsage.heapTotal,
        external: memoryUsage.external,
        rss: memoryUsage.rss,
        arrayBuffers: memoryUsage.arrayBuffers || 0
      };

      this.memoryHistory.push(memoryMetric);
      
      // Store CPU metrics
      const cpuMetric = {
        timestamp,
        user: cpuUsage.user,
        system: cpuUsage.system
      };

      this.cpuHistory.push(cpuMetric);
      this.lastCpuUsage = process.cpuUsage();

      // Trim history to prevent unbounded growth
      this.trimHistory();

      // Check for warnings
      this.checkResourceWarnings(memoryMetric, cpuMetric);

      // Auto cleanup if enabled
      if (this.options.enableAutoCleanup) {
        this.performAutoCleanup(memoryMetric);
      }

    } catch (error) {
      console.error('Error collecting resource metrics:', error);
    }
  }

  /**
   * Trim history arrays to prevent memory growth
   * @private
   */
  trimHistory() {
    const maxSize = this.options.maxHistorySize;
    
    if (this.memoryHistory.length > maxSize) {
      this.memoryHistory = this.memoryHistory.slice(-maxSize);
    }
    
    if (this.cpuHistory.length > maxSize) {
      this.cpuHistory = this.cpuHistory.slice(-maxSize);
    }
  }

  /**
   * Check for resource usage warnings
   * @param {Object} memoryMetric - Current memory metrics
   * @param {Object} cpuMetric - Current CPU metrics
   * @private
   */
  checkResourceWarnings(memoryMetric, cpuMetric) {
    const now = Date.now();
    
    // Check memory threshold
    if (memoryMetric.heapUsed > this.options.memoryThreshold) {
      this.addWarning('memory_threshold', {
        message: `Memory usage exceeded threshold: ${(memoryMetric.heapUsed / 1024 / 1024).toFixed(2)}MB`,
        heapUsed: memoryMetric.heapUsed,
        threshold: this.options.memoryThreshold,
        timestamp: now
      });
    }

    // Check for memory leaks (rapid growth)
    if (this.memoryHistory.length >= 5) {
      const recent = this.memoryHistory.slice(-5);
      const growth = recent[recent.length - 1].heapUsed - recent[0].heapUsed;
      const timeSpan = recent[recent.length - 1].timestamp - recent[0].timestamp;
      const growthRate = growth / timeSpan; // bytes per ms

      // If memory is growing faster than 1MB per minute
      if (growthRate > (1024 * 1024) / (60 * 1000)) {
        this.addWarning('memory_leak', {
          message: `Potential memory leak detected: ${(growth / 1024 / 1024).toFixed(2)}MB growth in ${(timeSpan / 1000).toFixed(1)}s`,
          growthRate: growthRate * 1000, // bytes per second
          growth,
          timeSpan,
          timestamp: now
        });
      }
    }
  }

  /**
   * Add a resource warning
   * @param {string} type - Warning type
   * @param {Object} details - Warning details
   * @private
   */
  addWarning(type, details) {
    // Avoid duplicate warnings within 5 minutes
    const recentWarnings = this.resourceWarnings.filter(
      w => w.type === type && (Date.now() - w.timestamp) < 5 * 60 * 1000
    );

    if (recentWarnings.length === 0) {
      this.resourceWarnings.push({ type, ...details });
      console.warn(`Resource warning [${type}]:`, details.message);
    }
  }

  /**
   * Perform automatic cleanup based on resource usage
   * @param {Object} memoryMetric - Current memory metrics
   * @private
   */
  performAutoCleanup(memoryMetric) {
    // Force garbage collection if memory usage is high and gc is available
    if (memoryMetric.heapUsed > this.options.memoryThreshold * 0.8) {
      if (global.gc) {
        try {
          global.gc();
          console.log('Performed garbage collection due to high memory usage');
        } catch (error) {
          console.error('Failed to perform garbage collection:', error);
        }
      }
    }

    // Clean up old warnings
    const fiveMinutesAgo = Date.now() - 5 * 60 * 1000;
    this.resourceWarnings = this.resourceWarnings.filter(
      w => w.timestamp > fiveMinutesAgo
    );
  }

  /**
   * Track event listener count for a specific emitter
   * @param {string} name - Name/identifier for the emitter
   * @param {EventEmitter} emitter - Event emitter to track
   */
  trackEventListeners(name, emitter) {
    if (!emitter || typeof emitter.eventNames !== 'function') {
      return;
    }

    try {
      const eventNames = emitter.eventNames();
      let totalListeners = 0;
      
      eventNames.forEach(eventName => {
        const listeners = emitter.listenerCount(eventName);
        totalListeners += listeners;
      });

      this.eventListenerCounts.set(name, {
        totalListeners,
        eventCount: eventNames.length,
        timestamp: Date.now()
      });

      // Warn if too many listeners
      if (totalListeners > 50) {
        this.addWarning('excessive_listeners', {
          message: `Excessive event listeners detected on ${name}: ${totalListeners} listeners`,
          emitterName: name,
          listenerCount: totalListeners,
          timestamp: Date.now()
        });
      }

    } catch (error) {
      console.error(`Error tracking event listeners for ${name}:`, error);
    }
  }

  /**
   * Get current resource usage snapshot
   * @returns {Object} Current resource usage
   */
  getCurrentUsage() {
    const memoryUsage = process.memoryUsage();
    const uptime = Date.now() - this.startTime;
    
    return {
      memory: {
        heapUsed: memoryUsage.heapUsed,
        heapTotal: memoryUsage.heapTotal,
        external: memoryUsage.external,
        rss: memoryUsage.rss,
        arrayBuffers: memoryUsage.arrayBuffers || 0,
        heapUsedMB: (memoryUsage.heapUsed / 1024 / 1024).toFixed(2),
        heapTotalMB: (memoryUsage.heapTotal / 1024 / 1024).toFixed(2)
      },
      uptime: {
        ms: uptime,
        seconds: Math.floor(uptime / 1000),
        minutes: Math.floor(uptime / 60000),
        formatted: this.formatUptime(uptime)
      },
      eventListeners: Object.fromEntries(this.eventListenerCounts),
      warnings: this.resourceWarnings.length,
      isMonitoring: this.isMonitoring
    };
  }

  /**
   * Format uptime in human-readable format
   * @param {number} uptime - Uptime in milliseconds
   * @returns {string} Formatted uptime
   * @private
   */
  formatUptime(uptime) {
    const seconds = Math.floor(uptime / 1000);
    const minutes = Math.floor(seconds / 60);
    const hours = Math.floor(minutes / 60);
    
    if (hours > 0) {
      return `${hours}h ${minutes % 60}m ${seconds % 60}s`;
    } else if (minutes > 0) {
      return `${minutes}m ${seconds % 60}s`;
    } else {
      return `${seconds}s`;
    }
  }

  /**
   * Get memory usage statistics
   * @returns {Object} Memory usage statistics
   */
  getMemoryStats() {
    if (this.memoryHistory.length === 0) {
      return null;
    }

    const heapUsedValues = this.memoryHistory.map(m => m.heapUsed);
    const heapTotalValues = this.memoryHistory.map(m => m.heapTotal);
    
    return {
      heapUsed: {
        current: heapUsedValues[heapUsedValues.length - 1],
        min: Math.min(...heapUsedValues),
        max: Math.max(...heapUsedValues),
        average: heapUsedValues.reduce((a, b) => a + b, 0) / heapUsedValues.length
      },
      heapTotal: {
        current: heapTotalValues[heapTotalValues.length - 1],
        min: Math.min(...heapTotalValues),
        max: Math.max(...heapTotalValues),
        average: heapTotalValues.reduce((a, b) => a + b, 0) / heapTotalValues.length
      },
      samples: this.memoryHistory.length,
      timeSpan: this.memoryHistory.length > 1 ? 
        this.memoryHistory[this.memoryHistory.length - 1].timestamp - this.memoryHistory[0].timestamp : 0
    };
  }

  /**
   * Get all resource warnings
   * @returns {Array} Array of resource warnings
   */
  getWarnings() {
    return [...this.resourceWarnings];
  }

  /**
   * Clear all warnings
   */
  clearWarnings() {
    this.resourceWarnings = [];
  }

  /**
   * Generate a resource usage report
   * @returns {string} Formatted resource report
   */
  generateReport() {
    const current = this.getCurrentUsage();
    const memoryStats = this.getMemoryStats();
    
    let report = '\n=== Resource Usage Report ===\n';
    
    // Current usage
    report += `\nCurrent Usage:\n`;
    report += `  Heap Used: ${current.memory.heapUsedMB}MB\n`;
    report += `  Heap Total: ${current.memory.heapTotalMB}MB\n`;
    report += `  RSS: ${(current.memory.rss / 1024 / 1024).toFixed(2)}MB\n`;
    report += `  External: ${(current.memory.external / 1024 / 1024).toFixed(2)}MB\n`;
    report += `  Uptime: ${current.uptime.formatted}\n`;
    
    // Memory statistics
    if (memoryStats) {
      report += `\nMemory Statistics (${memoryStats.samples} samples):\n`;
      report += `  Heap Used - Min: ${(memoryStats.heapUsed.min / 1024 / 1024).toFixed(2)}MB, `;
      report += `Max: ${(memoryStats.heapUsed.max / 1024 / 1024).toFixed(2)}MB, `;
      report += `Avg: ${(memoryStats.heapUsed.average / 1024 / 1024).toFixed(2)}MB\n`;
    }
    
    // Event listeners
    if (this.eventListenerCounts.size > 0) {
      report += `\nEvent Listeners:\n`;
      this.eventListenerCounts.forEach((info, name) => {
        report += `  ${name}: ${info.totalListeners} listeners (${info.eventCount} events)\n`;
      });
    }
    
    // Warnings
    if (this.resourceWarnings.length > 0) {
      report += `\nWarnings (${this.resourceWarnings.length}):\n`;
      this.resourceWarnings.forEach(warning => {
        const age = Math.floor((Date.now() - warning.timestamp) / 1000);
        report += `  [${warning.type}] ${warning.message} (${age}s ago)\n`;
      });
    } else {
      report += `\nNo resource warnings\n`;
    }
    
    report += `\n=== End Report ===\n`;
    return report;
  }

  /**
   * Export monitoring data as JSON
   * @returns {Object} Monitoring data
   */
  exportData() {
    return {
      startTime: this.startTime,
      currentUsage: this.getCurrentUsage(),
      memoryHistory: this.memoryHistory,
      cpuHistory: this.cpuHistory,
      eventListenerCounts: Object.fromEntries(this.eventListenerCounts),
      warnings: this.resourceWarnings,
      options: this.options,
      exportedAt: Date.now()
    };
  }

  /**
   * Clean up resources and stop monitoring
   */
  cleanup() {
    this.stopMonitoring();
    this.memoryHistory = [];
    this.cpuHistory = [];
    this.eventListenerCounts.clear();
    this.resourceWarnings = [];
  }
}

module.exports = ResourceMonitor;