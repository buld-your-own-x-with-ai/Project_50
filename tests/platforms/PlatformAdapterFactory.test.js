const PlatformAdapterFactory = require('../../src/platforms/PlatformAdapterFactory');
const PlatformDetector = require('../../src/platforms/PlatformDetector');

// Mock PlatformDetector
jest.mock('../../src/platforms/PlatformDetector');

// Import the actual platform adapters
const WindowsPlatformAdapter = require('../../src/platforms/WindowsPlatformAdapter');
const MacOSPlatformAdapter = require('../../src/platforms/MacOSPlatformAdapter');
const LinuxPlatformAdapter = require('../../src/platforms/LinuxPlatformAdapter');

describe('PlatformAdapterFactory', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('createForCurrentPlatform', () => {
    it('should create adapter for current platform', () => {
      PlatformDetector.getCurrentPlatform.mockReturnValue('win32');
      
      const adapter = PlatformAdapterFactory.createForCurrentPlatform();
      
      expect(adapter).toBeInstanceOf(WindowsPlatformAdapter);
      expect(PlatformDetector.getCurrentPlatform).toHaveBeenCalledTimes(1);
    });
  });

  describe('createForPlatform', () => {
    it('should create WindowsPlatformAdapter for win32', () => {
      const adapter = PlatformAdapterFactory.createForPlatform('win32');
      expect(adapter).toBeInstanceOf(WindowsPlatformAdapter);
    });

    it('should create MacOSPlatformAdapter for darwin', () => {
      const adapter = PlatformAdapterFactory.createForPlatform('darwin');
      expect(adapter).toBeInstanceOf(MacOSPlatformAdapter);
    });

    it('should create LinuxPlatformAdapter for linux', () => {
      const adapter = PlatformAdapterFactory.createForPlatform('linux');
      expect(adapter).toBeInstanceOf(LinuxPlatformAdapter);
    });

    it('should throw error for unsupported platform', () => {
      expect(() => PlatformAdapterFactory.createForPlatform('freebsd'))
        .toThrow('Unsupported platform: freebsd. Supported platforms are: win32, darwin, linux');
    });
  });

  describe('getSupportedPlatforms', () => {
    it('should return array of supported platforms', () => {
      const platforms = PlatformAdapterFactory.getSupportedPlatforms();
      expect(platforms).toEqual(['win32', 'darwin', 'linux']);
    });
  });

  describe('isPlatformSupported', () => {
    it('should return true for supported platforms', () => {
      expect(PlatformAdapterFactory.isPlatformSupported('win32')).toBe(true);
      expect(PlatformAdapterFactory.isPlatformSupported('darwin')).toBe(true);
      expect(PlatformAdapterFactory.isPlatformSupported('linux')).toBe(true);
    });

    it('should return false for unsupported platforms', () => {
      expect(PlatformAdapterFactory.isPlatformSupported('freebsd')).toBe(false);
      expect(PlatformAdapterFactory.isPlatformSupported('aix')).toBe(false);
    });
  });
});