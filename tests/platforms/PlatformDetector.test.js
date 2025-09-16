const os = require('os');
const PlatformDetector = require('../../src/platforms/PlatformDetector');

// Mock os module
jest.mock('os');

describe('PlatformDetector', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('getCurrentPlatform', () => {
    it('should return the current platform from os.platform()', () => {
      os.platform.mockReturnValue('win32');
      expect(PlatformDetector.getCurrentPlatform()).toBe('win32');
      expect(os.platform).toHaveBeenCalledTimes(1);
    });
  });

  describe('isWindows', () => {
    it('should return true when platform is win32', () => {
      os.platform.mockReturnValue('win32');
      expect(PlatformDetector.isWindows()).toBe(true);
    });

    it('should return false when platform is not win32', () => {
      os.platform.mockReturnValue('darwin');
      expect(PlatformDetector.isWindows()).toBe(false);
    });
  });

  describe('isMacOS', () => {
    it('should return true when platform is darwin', () => {
      os.platform.mockReturnValue('darwin');
      expect(PlatformDetector.isMacOS()).toBe(true);
    });

    it('should return false when platform is not darwin', () => {
      os.platform.mockReturnValue('linux');
      expect(PlatformDetector.isMacOS()).toBe(false);
    });
  });

  describe('isLinux', () => {
    it('should return true when platform is linux', () => {
      os.platform.mockReturnValue('linux');
      expect(PlatformDetector.isLinux()).toBe(true);
    });

    it('should return false when platform is not linux', () => {
      os.platform.mockReturnValue('win32');
      expect(PlatformDetector.isLinux()).toBe(false);
    });
  });

  describe('getPlatformInfo', () => {
    it('should return detailed platform information', () => {
      os.platform.mockReturnValue('win32');
      os.release.mockReturnValue('10.0.19041');
      os.arch.mockReturnValue('x64');
      os.type.mockReturnValue('Windows_NT');
      os.version = jest.fn().mockReturnValue('Windows 10 Pro');

      const info = PlatformDetector.getPlatformInfo();

      expect(info).toEqual({
        platform: 'win32',
        release: '10.0.19041',
        arch: 'x64',
        type: 'Windows_NT',
        version: 'Windows 10 Pro'
      });
    });

    it('should handle missing os.version function', () => {
      os.platform.mockReturnValue('linux');
      os.release.mockReturnValue('5.4.0');
      os.arch.mockReturnValue('x64');
      os.type.mockReturnValue('Linux');
      delete os.version;

      const info = PlatformDetector.getPlatformInfo();

      expect(info.version).toBe('unknown');
    });
  });

  describe('isSupportedPlatform', () => {
    it('should return true for win32', () => {
      os.platform.mockReturnValue('win32');
      expect(PlatformDetector.isSupportedPlatform()).toBe(true);
    });

    it('should return true for darwin', () => {
      os.platform.mockReturnValue('darwin');
      expect(PlatformDetector.isSupportedPlatform()).toBe(true);
    });

    it('should return true for linux', () => {
      os.platform.mockReturnValue('linux');
      expect(PlatformDetector.isSupportedPlatform()).toBe(true);
    });

    it('should return false for unsupported platforms', () => {
      os.platform.mockReturnValue('freebsd');
      expect(PlatformDetector.isSupportedPlatform()).toBe(false);
    });
  });
});