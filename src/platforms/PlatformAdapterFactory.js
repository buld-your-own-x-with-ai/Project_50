const PlatformDetector = require('./PlatformDetector');

/**
 * Factory class for creating platform-specific adapters with lazy loading optimization
 */
class PlatformAdapterFactory {
  // Cache for platform adapters to avoid repeated instantiation
  static _adapterCache = new Map();
  static _moduleCache = new Map();

  /**
   * Create the appropriate platform adapter for the current system
   * @param {boolean} useCache - Whether to use cached instance (default: true)
   * @returns {PlatformAdapter} Platform-specific adapter instance
   * @throws {Error} If the platform is not supported
   */
  static createForCurrentPlatform(useCache = true) {
    const platform = PlatformDetector.getCurrentPlatform();
    return PlatformAdapterFactory.createForPlatform(platform, useCache);
  }

  /**
   * Create a platform adapter for the specified platform with caching
   * @param {string} platform - Platform name ('win32', 'darwin', 'linux')
   * @param {boolean} useCache - Whether to use cached instance (default: true)
   * @returns {PlatformAdapter} Platform-specific adapter instance
   * @throws {Error} If the platform is not supported
   */
  static createForPlatform(platform, useCache = true) {
    // Return cached instance if available and caching is enabled
    if (useCache && PlatformAdapterFactory._adapterCache.has(platform)) {
      return PlatformAdapterFactory._adapterCache.get(platform);
    }

    let adapter;
    
    switch (platform) {
      case 'win32':
        adapter = PlatformAdapterFactory._createWindowsAdapter();
        break;
      
      case 'darwin':
        adapter = PlatformAdapterFactory._createMacOSAdapter();
        break;
      
      case 'linux':
        adapter = PlatformAdapterFactory._createLinuxAdapter();
        break;
      
      default:
        throw new Error(`Unsupported platform: ${platform}. Supported platforms are: win32, darwin, linux`);
    }

    // Cache the adapter instance if caching is enabled
    if (useCache) {
      PlatformAdapterFactory._adapterCache.set(platform, adapter);
    }

    return adapter;
  }

  /**
   * Create Windows platform adapter with lazy module loading
   * @returns {WindowsPlatformAdapter} Windows adapter instance
   * @private
   */
  static _createWindowsAdapter() {
    if (!PlatformAdapterFactory._moduleCache.has('windows')) {
      const WindowsPlatformAdapter = require('./WindowsPlatformAdapter');
      PlatformAdapterFactory._moduleCache.set('windows', WindowsPlatformAdapter);
    }
    
    const WindowsPlatformAdapter = PlatformAdapterFactory._moduleCache.get('windows');
    return new WindowsPlatformAdapter();
  }

  /**
   * Create macOS platform adapter with lazy module loading
   * @returns {MacOSPlatformAdapter} macOS adapter instance
   * @private
   */
  static _createMacOSAdapter() {
    if (!PlatformAdapterFactory._moduleCache.has('macos')) {
      const MacOSPlatformAdapter = require('./MacOSPlatformAdapter');
      PlatformAdapterFactory._moduleCache.set('macos', MacOSPlatformAdapter);
    }
    
    const MacOSPlatformAdapter = PlatformAdapterFactory._moduleCache.get('macos');
    return new MacOSPlatformAdapter();
  }

  /**
   * Create Linux platform adapter with lazy module loading
   * @returns {LinuxPlatformAdapter} Linux adapter instance
   * @private
   */
  static _createLinuxAdapter() {
    if (!PlatformAdapterFactory._moduleCache.has('linux')) {
      const LinuxPlatformAdapter = require('./LinuxPlatformAdapter');
      PlatformAdapterFactory._moduleCache.set('linux', LinuxPlatformAdapter);
    }
    
    const LinuxPlatformAdapter = PlatformAdapterFactory._moduleCache.get('linux');
    return new LinuxPlatformAdapter();
  }

  /**
   * Get all supported platform names
   * @returns {string[]} Array of supported platform names
   */
  static getSupportedPlatforms() {
    return ['win32', 'darwin', 'linux'];
  }

  /**
   * Check if a platform is supported
   * @param {string} platform - Platform name to check
   * @returns {boolean} True if platform is supported
   */
  static isPlatformSupported(platform) {
    return PlatformAdapterFactory.getSupportedPlatforms().includes(platform);
  }

  /**
   * Clear cached adapters and modules (useful for testing or memory cleanup)
   * @param {string} platform - Specific platform to clear, or null for all
   */
  static clearCache(platform = null) {
    if (platform) {
      PlatformAdapterFactory._adapterCache.delete(platform);
      PlatformAdapterFactory._moduleCache.delete(platform);
    } else {
      PlatformAdapterFactory._adapterCache.clear();
      PlatformAdapterFactory._moduleCache.clear();
    }
  }

  /**
   * Get cache statistics for monitoring
   * @returns {Object} Cache statistics
   */
  static getCacheStats() {
    return {
      adapterCacheSize: PlatformAdapterFactory._adapterCache.size,
      moduleCacheSize: PlatformAdapterFactory._moduleCache.size,
      cachedPlatforms: Array.from(PlatformAdapterFactory._adapterCache.keys())
    };
  }
}

module.exports = PlatformAdapterFactory;