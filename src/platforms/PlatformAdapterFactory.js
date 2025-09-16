const PlatformDetector = require('./PlatformDetector');

/**
 * Factory class for creating platform-specific adapters
 */
class PlatformAdapterFactory {
  /**
   * Create the appropriate platform adapter for the current system
   * @returns {PlatformAdapter} Platform-specific adapter instance
   * @throws {Error} If the platform is not supported
   */
  static createForCurrentPlatform() {
    const platform = PlatformDetector.getCurrentPlatform();
    return PlatformAdapterFactory.createForPlatform(platform);
  }

  /**
   * Create a platform adapter for the specified platform
   * @param {string} platform - Platform name ('win32', 'darwin', 'linux')
   * @returns {PlatformAdapter} Platform-specific adapter instance
   * @throws {Error} If the platform is not supported
   */
  static createForPlatform(platform) {
    switch (platform) {
      case 'win32':
        const WindowsPlatformAdapter = require('./WindowsPlatformAdapter');
        return new WindowsPlatformAdapter();
      
      case 'darwin':
        const MacOSPlatformAdapter = require('./MacOSPlatformAdapter');
        return new MacOSPlatformAdapter();
      
      case 'linux':
        const LinuxPlatformAdapter = require('./LinuxPlatformAdapter');
        return new LinuxPlatformAdapter();
      
      default:
        throw new Error(`Unsupported platform: ${platform}. Supported platforms are: win32, darwin, linux`);
    }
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
}

module.exports = PlatformAdapterFactory;