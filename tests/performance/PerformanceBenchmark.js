const { performance } = require('perf_hooks');

/**
 * Performance benchmark utility for measuring and reporting performance metrics
 */
class PerformanceBenchmark {
  constructor(name) {
    this.name = name;
    this.measurements = [];
    this.startTime = null;
    this.endTime = null;
  }

  /**
   * Start timing a measurement
   * @param {string} label - Label for this measurement
   */
  start(label = 'default') {
    this.startTime = performance.now();
    this.currentLabel = label;
  }

  /**
   * End timing and record the measurement
   * @returns {number} Duration in milliseconds
   */
  end() {
    if (!this.startTime) {
      throw new Error('Must call start() before end()');
    }

    this.endTime = performance.now();
    const duration = this.endTime - this.startTime;
    
    this.measurements.push({
      label: this.currentLabel,
      duration,
      timestamp: Date.now()
    });

    this.startTime = null;
    return duration;
  }

  /**
   * Measure the execution time of a function
   * @param {string} label - Label for this measurement
   * @param {Function} fn - Function to measure
   * @returns {Promise<any>} Result of the function
   */
  async measure(label, fn) {
    this.start(label);
    try {
      const result = await fn();
      this.end();
      return result;
    } catch (error) {
      this.end();
      throw error;
    }
  }

  /**
   * Measure multiple iterations of a function
   * @param {string} label - Label for this measurement
   * @param {Function} fn - Function to measure
   * @param {number} iterations - Number of iterations
   * @returns {Object} Statistics about the measurements
   */
  async measureIterations(label, fn, iterations = 10) {
    const durations = [];
    
    for (let i = 0; i < iterations; i++) {
      const duration = await this.measure(`${label}_${i}`, fn);
      durations.push(duration);
    }

    const stats = this.calculateStats(durations);
    
    // Add summary measurement
    this.measurements.push({
      label: `${label}_summary`,
      duration: stats.average,
      iterations,
      stats,
      timestamp: Date.now()
    });

    return stats;
  }

  /**
   * Calculate statistics for an array of durations
   * @param {number[]} durations - Array of duration measurements
   * @returns {Object} Statistics object
   */
  calculateStats(durations) {
    const sorted = [...durations].sort((a, b) => a - b);
    const sum = durations.reduce((acc, val) => acc + val, 0);
    
    return {
      count: durations.length,
      min: Math.min(...durations),
      max: Math.max(...durations),
      average: sum / durations.length,
      median: sorted[Math.floor(sorted.length / 2)],
      p95: sorted[Math.floor(sorted.length * 0.95)],
      p99: sorted[Math.floor(sorted.length * 0.99)],
      standardDeviation: this.calculateStandardDeviation(durations, sum / durations.length)
    };
  }

  /**
   * Calculate standard deviation
   * @param {number[]} values - Array of values
   * @param {number} mean - Mean of the values
   * @returns {number} Standard deviation
   */
  calculateStandardDeviation(values, mean) {
    const squaredDifferences = values.map(value => Math.pow(value - mean, 2));
    const avgSquaredDiff = squaredDifferences.reduce((acc, val) => acc + val, 0) / values.length;
    return Math.sqrt(avgSquaredDiff);
  }

  /**
   * Get all measurements
   * @returns {Array} Array of measurement objects
   */
  getMeasurements() {
    return [...this.measurements];
  }

  /**
   * Get measurements by label
   * @param {string} label - Label to filter by
   * @returns {Array} Filtered measurements
   */
  getMeasurementsByLabel(label) {
    return this.measurements.filter(m => m.label === label);
  }

  /**
   * Generate a performance report
   * @returns {string} Formatted performance report
   */
  generateReport() {
    if (this.measurements.length === 0) {
      return `Performance Report for ${this.name}: No measurements recorded`;
    }

    let report = `\n=== Performance Report for ${this.name} ===\n`;
    
    // Group measurements by label
    const groupedMeasurements = this.measurements.reduce((acc, measurement) => {
      if (!acc[measurement.label]) {
        acc[measurement.label] = [];
      }
      acc[measurement.label].push(measurement);
      return acc;
    }, {});

    // Generate report for each label
    Object.entries(groupedMeasurements).forEach(([label, measurements]) => {
      if (measurements.length === 1) {
        const m = measurements[0];
        if (m.stats) {
          // Summary measurement
          report += `\n${label}:\n`;
          report += `  Iterations: ${m.iterations}\n`;
          report += `  Average: ${m.stats.average.toFixed(2)}ms\n`;
          report += `  Min: ${m.stats.min.toFixed(2)}ms\n`;
          report += `  Max: ${m.stats.max.toFixed(2)}ms\n`;
          report += `  Median: ${m.stats.median.toFixed(2)}ms\n`;
          report += `  95th percentile: ${m.stats.p95.toFixed(2)}ms\n`;
          report += `  99th percentile: ${m.stats.p99.toFixed(2)}ms\n`;
          report += `  Std Dev: ${m.stats.standardDeviation.toFixed(2)}ms\n`;
        } else {
          // Single measurement
          report += `\n${label}: ${m.duration.toFixed(2)}ms\n`;
        }
      } else {
        // Multiple measurements for same label
        const durations = measurements.map(m => m.duration);
        const stats = this.calculateStats(durations);
        
        report += `\n${label} (${measurements.length} measurements):\n`;
        report += `  Average: ${stats.average.toFixed(2)}ms\n`;
        report += `  Min: ${stats.min.toFixed(2)}ms\n`;
        report += `  Max: ${stats.max.toFixed(2)}ms\n`;
        report += `  Median: ${stats.median.toFixed(2)}ms\n`;
      }
    });

    // Overall statistics
    const allDurations = this.measurements
      .filter(m => !m.stats) // Exclude summary measurements
      .map(m => m.duration);
    
    if (allDurations.length > 0) {
      const overallStats = this.calculateStats(allDurations);
      report += `\n=== Overall Statistics ===\n`;
      report += `Total measurements: ${allDurations.length}\n`;
      report += `Average duration: ${overallStats.average.toFixed(2)}ms\n`;
      report += `Total time: ${allDurations.reduce((acc, val) => acc + val, 0).toFixed(2)}ms\n`;
    }

    report += `\n=== End Report ===\n`;
    return report;
  }

  /**
   * Clear all measurements
   */
  clear() {
    this.measurements = [];
    this.startTime = null;
    this.endTime = null;
  }

  /**
   * Export measurements as JSON
   * @returns {string} JSON string of measurements
   */
  exportJSON() {
    return JSON.stringify({
      name: this.name,
      measurements: this.measurements,
      generatedAt: new Date().toISOString()
    }, null, 2);
  }

  /**
   * Check if a measurement meets performance threshold
   * @param {string} label - Label to check
   * @param {number} threshold - Threshold in milliseconds
   * @returns {boolean} True if all measurements for label are under threshold
   */
  meetsThreshold(label, threshold) {
    const measurements = this.getMeasurementsByLabel(label);
    return measurements.every(m => m.duration <= threshold);
  }

  /**
   * Get performance warnings for measurements exceeding thresholds
   * @param {Object} thresholds - Object mapping labels to threshold values
   * @returns {Array} Array of warning messages
   */
  getPerformanceWarnings(thresholds) {
    const warnings = [];
    
    Object.entries(thresholds).forEach(([label, threshold]) => {
      const measurements = this.getMeasurementsByLabel(label);
      const exceeding = measurements.filter(m => m.duration > threshold);
      
      if (exceeding.length > 0) {
        const maxDuration = Math.max(...exceeding.map(m => m.duration));
        warnings.push(
          `${label}: ${exceeding.length} measurements exceeded ${threshold}ms threshold (max: ${maxDuration.toFixed(2)}ms)`
        );
      }
    });
    
    return warnings;
  }
}

module.exports = PerformanceBenchmark;