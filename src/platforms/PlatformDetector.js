const os = require('os');

/**
 * Utility class for detecting the current platform and creating appropriate adapters
 */
class PlatformDetector {
  /**
   * Get the current platform name
   * @returns {string} Platform name ('win32', 'darwin', 'linux')
   */
  static getCurrentPlatform() {
    return os.platform();
  }

  /**
   * Check if the current platform is Windows
   * @returns {boolean}
   */
  static isWindows() {
    return os.platform() === 'win32';
  }

  /**
   * Check if the current platform is macOS
   * @returns {boolean}
   */
  static isMacOS() {
    return os.platform() === 'darwin';
  }

  /**
   * Check if the current platform is Linux
   * @returns {boolean}
   */
  static isLinux() {
    return os.platform() === 'linux';
  }

  /**
   * Get detailed platform information
   * @returns {Object} Platform information including name, version, and architecture
   */
  static getPlatformInfo() {
    return {
      platform: os.platform(),
      release: os.release(),
      arch: os.arch(),
      type: os.type(),
      version: os.version ? os.version() : 'unknown'
    };
  }

  /**
   * Check if the platform is supported for wallpaper mode
   * @returns {boolean}
   */
  static isSupportedPlatform() {
    const platform = os.platform();
    return platform === 'win32' || platform === 'darwin' || platform === 'linux';
  }
}

module.exports = PlatformDetector;