// Import testing library setup
import '@testing-library/jest-dom';

// Mock Electron modules for testing
const mockApp = {
  getPath: jest.fn(() => '/mock/user/data')
};

const mockFs = {
  existsSync: jest.fn(),
  readFileSync: jest.fn(),
  writeFileSync: jest.fn(),
  mkdirSync: jest.fn()
};

// Mock electron module
jest.mock('electron', () => ({
  app: mockApp
}));

// Mock fs module
jest.mock('fs', () => mockFs);

// Mock path module
jest.mock('path', () => ({
  join: jest.fn((...args) => args.join('/')),
  dirname: jest.fn((path) => path.split('/').slice(0, -1).join('/'))
}));

// Mock window.electronAPI for renderer tests
global.window = global.window || {};
global.window.electronAPI = {
  getWallpaperSettings: jest.fn(),
  updateWallpaperSettings: jest.fn(),
  reportRendererError: jest.fn(),
  getPlatform: jest.fn(() => 'win32'),
  getVersion: jest.fn(() => '26.0.0')
};

global.mockApp = mockApp;
global.mockFs = mockFs;