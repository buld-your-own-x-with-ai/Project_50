const InteractionController = require('../../src/components/InteractionController');
const { BrowserWindow, screen } = require('electron');

// Mock Electron modules
jest.mock('electron', () => ({
  BrowserWindow: jest.fn(),
  screen: {
    getPrimaryDisplay: jest.fn(),
    on: jest.fn(),
    removeListener: jest.fn()
  },
  globalShortcut: {
    register: jest.fn(),
    unregister: jest.fn()
  }
}));

describe('InteractionController', () => {
  let mockWindow;
  let mockWebContents;
  let interactionController;

  beforeEach(() => {
    // Reset all mocks
    jest.clearAllMocks();

    // Mock WebContents
    mockWebContents = {
      on: jest.fn(),
      removeAllListeners: jest.fn()
    };

    // Mock BrowserWindow
    mockWindow = {
      setIgnoreMouseEvents: jest.fn(),
      isDestroyed: jest.fn().mockReturnValue(false),
      webContents: mockWebContents
    };

    // Mock screen display
    screen.getPrimaryDisplay.mockReturnValue({
      bounds: { width: 1920, height: 1080 }
    });
  });

  afterEach(() => {
    if (interactionController) {
      interactionController.cleanup();
    }
  });

  describe('Constructor', () => {
    test('should create InteractionController with valid window', () => {
      interactionController = new InteractionController(mockWindow);
      
      expect(interactionController.window).toBe(mockWindow);
      expect(interactionController.isInteractive).toBe(true);
      expect(interactionController.clickThroughEnabled).toBe(false);
      expect(interactionController.desktopProtectionEnabled).toBe(true);
    });

    test('should throw error when window is not provided', () => {
      expect(() => {
        new InteractionController(null);
      }).toThrow('Window instance is required');
    });

    test('should initialize desktop regions on creation', () => {
      interactionController = new InteractionController(mockWindow);
      
      expect(screen.getPrimaryDisplay).toHaveBeenCalled();
      expect(screen.on).toHaveBeenCalledWith('display-metrics-changed', expect.any(Function));
    });
  });

  describe('enableInteractions', () => {
    beforeEach(() => {
      interactionController = new InteractionController(mockWindow);
    });

    test('should enable window interactions successfully', () => {
      const result = interactionController.enableInteractions();
      
      expect(result).toBe(true);
      expect(mockWindow.setIgnoreMouseEvents).toHaveBeenCalledWith(false);
      expect(interactionController.isInteractive).toBe(true);
      expect(mockWebContents.on).toHaveBeenCalledWith('before-input-event', expect.any(Function));
    });

    test('should return false when window is destroyed', () => {
      mockWindow.isDestroyed.mockReturnValue(true);
      
      const result = interactionController.enableInteractions();
      
      expect(result).toBe(false);
      expect(mockWindow.setIgnoreMouseEvents).not.toHaveBeenCalled();
    });

    test('should handle errors gracefully', () => {
      mockWindow.setIgnoreMouseEvents.mockImplementation(() => {
        throw new Error('Test error');
      });
      
      const result = interactionController.enableInteractions();
      
      expect(result).toBe(false);
    });
  });

  describe('disableInteractions', () => {
    beforeEach(() => {
      interactionController = new InteractionController(mockWindow);
    });

    test('should disable window interactions successfully', () => {
      const result = interactionController.disableInteractions();
      
      expect(result).toBe(true);
      expect(mockWindow.setIgnoreMouseEvents).toHaveBeenCalledWith(true);
      expect(interactionController.isInteractive).toBe(false);
      expect(mockWebContents.removeAllListeners).toHaveBeenCalledWith('before-input-event');
    });

    test('should return false when window is destroyed', () => {
      mockWindow.isDestroyed.mockReturnValue(true);
      
      const result = interactionController.disableInteractions();
      
      expect(result).toBe(false);
      expect(mockWindow.setIgnoreMouseEvents).not.toHaveBeenCalled();
    });

    test('should handle errors gracefully', () => {
      mockWindow.setIgnoreMouseEvents.mockImplementation(() => {
        throw new Error('Test error');
      });
      
      const result = interactionController.disableInteractions();
      
      expect(result).toBe(false);
    });
  });

  describe('handleClickThrough', () => {
    beforeEach(() => {
      interactionController = new InteractionController(mockWindow);
    });

    test('should enable click-through with forwarding', () => {
      const result = interactionController.handleClickThrough(true, { forward: true });
      
      expect(result).toBe(true);
      expect(mockWindow.setIgnoreMouseEvents).toHaveBeenCalledWith(true, { forward: true });
      expect(interactionController.clickThroughEnabled).toBe(true);
    });

    test('should enable click-through without forwarding', () => {
      const result = interactionController.handleClickThrough(true, { forward: false });
      
      expect(result).toBe(true);
      expect(mockWindow.setIgnoreMouseEvents).toHaveBeenCalledWith(true, { forward: false });
    });

    test('should disable click-through', () => {
      const result = interactionController.handleClickThrough(false);
      
      expect(result).toBe(true);
      expect(mockWindow.setIgnoreMouseEvents).toHaveBeenCalledWith(false);
      expect(interactionController.clickThroughEnabled).toBe(false);
    });

    test('should handle exclude regions', () => {
      const excludeRegions = [
        { x: 0, y: 0, width: 100, height: 100 }
      ];
      
      const result = interactionController.handleClickThrough(true, { excludeRegions });
      
      expect(result).toBe(true);
      expect(interactionController.excludeRegions).toEqual(excludeRegions);
    });

    test('should return false when window is destroyed', () => {
      mockWindow.isDestroyed.mockReturnValue(true);
      
      const result = interactionController.handleClickThrough(true);
      
      expect(result).toBe(false);
    });
  });

  describe('manageInputEvents', () => {
    beforeEach(() => {
      interactionController = new InteractionController(mockWindow);
    });

    test('should enable mouse input events', () => {
      const result = interactionController.manageInputEvents('mouse', true);
      
      expect(result).toBe(true);
      expect(mockWindow.setIgnoreMouseEvents).toHaveBeenCalledWith(false);
    });

    test('should disable mouse input events', () => {
      const result = interactionController.manageInputEvents('mouse', false);
      
      expect(result).toBe(true);
      expect(mockWindow.setIgnoreMouseEvents).toHaveBeenCalledWith(true);
    });

    test('should handle keyboard input events', () => {
      const result = interactionController.manageInputEvents('keyboard', true);
      
      expect(result).toBe(true);
      // Keyboard events are handled through web contents, no direct window method
    });

    test('should handle touch input events', () => {
      const result = interactionController.manageInputEvents('touch', true);
      
      expect(result).toBe(true);
      // Touch events would be handled similarly to mouse
    });

    test('should handle unknown event type', () => {
      const result = interactionController.manageInputEvents('unknown', true);
      
      expect(result).toBe(false);
    });
  });

  describe('isDesktopShortcutClick', () => {
    beforeEach(() => {
      interactionController = new InteractionController(mockWindow);
    });

    test('should detect click in desktop icon region', () => {
      // Set up desktop icon regions
      interactionController.desktopIconRegions = [
        { x: 20, y: 20, width: 80, height: 80 }
      ];
      
      const result = interactionController.isDesktopShortcutClick({ x: 50, y: 50 });
      
      expect(result).toBe(true);
    });

    test('should detect click in taskbar region', () => {
      // Set up taskbar region
      interactionController.taskbarRegion = { x: 0, y: 1040, width: 1920, height: 40 };
      
      const result = interactionController.isDesktopShortcutClick({ x: 100, y: 1050 });
      
      expect(result).toBe(true);
    });

    test('should detect click in system UI region', () => {
      // Set up system UI regions
      interactionController.systemUIRegions = [
        { x: 1720, y: 1040, width: 200, height: 40 }
      ];
      
      const result = interactionController.isDesktopShortcutClick({ x: 1800, y: 1050 });
      
      expect(result).toBe(true);
    });

    test('should return false for clicks outside protected regions', () => {
      const result = interactionController.isDesktopShortcutClick({ x: 500, y: 500 });
      
      expect(result).toBe(false);
    });
  });

  describe('isPointInRegion', () => {
    beforeEach(() => {
      interactionController = new InteractionController(mockWindow);
    });

    test('should return true for point inside region', () => {
      const point = { x: 50, y: 50 };
      const region = { x: 0, y: 0, width: 100, height: 100 };
      
      const result = interactionController.isPointInRegion(point, region);
      
      expect(result).toBe(true);
    });

    test('should return false for point outside region', () => {
      const point = { x: 150, y: 150 };
      const region = { x: 0, y: 0, width: 100, height: 100 };
      
      const result = interactionController.isPointInRegion(point, region);
      
      expect(result).toBe(false);
    });

    test('should return true for point on region boundary', () => {
      const point = { x: 100, y: 100 };
      const region = { x: 0, y: 0, width: 100, height: 100 };
      
      const result = interactionController.isPointInRegion(point, region);
      
      expect(result).toBe(true);
    });
  });

  describe('updateDesktopRegions', () => {
    beforeEach(() => {
      interactionController = new InteractionController(mockWindow);
    });

    test('should update regions for Windows platform', () => {
      const originalPlatform = process.platform;
      Object.defineProperty(process, 'platform', { value: 'win32' });
      
      interactionController.updateDesktopRegions();
      
      expect(interactionController.taskbarRegion).toBeDefined();
      expect(interactionController.taskbarRegion.y).toBe(1040); // 1080 - 40
      expect(interactionController.desktopIconRegions.length).toBeGreaterThan(0);
      expect(interactionController.systemUIRegions.length).toBeGreaterThan(0);
      
      Object.defineProperty(process, 'platform', { value: originalPlatform });
    });

    test('should update regions for macOS platform', () => {
      const originalPlatform = process.platform;
      Object.defineProperty(process, 'platform', { value: 'darwin' });
      
      interactionController.updateDesktopRegions();
      
      expect(interactionController.taskbarRegion).toBeDefined();
      expect(interactionController.taskbarRegion.y).toBe(1020); // 1080 - 60
      expect(interactionController.systemUIRegions.length).toBeGreaterThan(0);
      
      Object.defineProperty(process, 'platform', { value: originalPlatform });
    });

    test('should update regions for Linux platform', () => {
      const originalPlatform = process.platform;
      Object.defineProperty(process, 'platform', { value: 'linux' });
      
      interactionController.updateDesktopRegions();
      
      expect(interactionController.taskbarRegion).toBeDefined();
      expect(interactionController.taskbarRegion.y).toBe(1040); // 1080 - 40
      
      Object.defineProperty(process, 'platform', { value: originalPlatform });
    });
  });

  describe('getInteractionState', () => {
    beforeEach(() => {
      interactionController = new InteractionController(mockWindow);
    });

    test('should return current interaction state', () => {
      interactionController.isInteractive = true;
      interactionController.clickThroughEnabled = false;
      interactionController.desktopProtectionEnabled = true;
      interactionController.mousePosition = { x: 100, y: 200 };
      
      const state = interactionController.getInteractionState();
      
      expect(state).toEqual({
        isInteractive: true,
        clickThroughEnabled: false,
        desktopProtectionEnabled: true,
        mousePosition: { x: 100, y: 200 },
        desktopRegions: {
          icons: expect.any(Number),
          taskbar: expect.any(Number),
          systemUI: expect.any(Number)
        }
      });
    });
  });

  describe('setDesktopProtection', () => {
    beforeEach(() => {
      interactionController = new InteractionController(mockWindow);
    });

    test('should enable desktop protection', () => {
      interactionController.setDesktopProtection(true);
      
      expect(interactionController.desktopProtectionEnabled).toBe(true);
    });

    test('should disable desktop protection', () => {
      interactionController.setDesktopProtection(false);
      
      expect(interactionController.desktopProtectionEnabled).toBe(false);
    });
  });

  describe('handleInputEvent', () => {
    beforeEach(() => {
      interactionController = new InteractionController(mockWindow);
      // Spy on the handler methods
      jest.spyOn(interactionController, 'handleMouseClick');
      jest.spyOn(interactionController, 'handleMouseMove');
      jest.spyOn(interactionController, 'handleKeyPress');
    });

    test('should handle mouse down events', () => {
      const mockEvent = {};
      const mockInput = { type: 'mouseDown', x: 100, y: 200 };
      
      interactionController.handleInputEvent(mockEvent, mockInput);
      
      expect(interactionController.handleMouseClick).toHaveBeenCalledWith(mockInput);
    });

    test('should handle mouse move events', () => {
      const mockEvent = {};
      const mockInput = { type: 'mouseMove', x: 100, y: 200 };
      
      interactionController.handleInputEvent(mockEvent, mockInput);
      
      expect(interactionController.handleMouseMove).toHaveBeenCalledWith(mockInput);
    });

    test('should handle key down events', () => {
      const mockEvent = {};
      const mockInput = { type: 'keyDown', key: 'Enter' };
      
      interactionController.handleInputEvent(mockEvent, mockInput);
      
      expect(interactionController.handleKeyPress).toHaveBeenCalledWith(mockInput);
    });

    test('should handle errors gracefully', () => {
      interactionController.handleMouseClick.mockImplementation(() => {
        throw new Error('Test error');
      });
      
      const mockEvent = {};
      const mockInput = { type: 'mouseDown', x: 100, y: 200 };
      
      expect(() => {
        interactionController.handleInputEvent(mockEvent, mockInput);
      }).not.toThrow();
    });
  });

  describe('handleMouseClick with desktop protection', () => {
    beforeEach(() => {
      interactionController = new InteractionController(mockWindow);
      jest.spyOn(interactionController, 'isDesktopShortcutClick');
      jest.useFakeTimers();
    });

    afterEach(() => {
      jest.useRealTimers();
    });

    test('should enable click-through for desktop shortcut clicks', () => {
      interactionController.isDesktopShortcutClick.mockReturnValue(true);
      
      const mockInput = { x: 50, y: 50 };
      interactionController.handleMouseClick(mockInput);
      
      expect(mockWindow.setIgnoreMouseEvents).toHaveBeenCalledWith(true, { forward: true });
      
      // Fast-forward time to check if interactions are re-enabled
      jest.advanceTimersByTime(100);
      
      expect(mockWindow.setIgnoreMouseEvents).toHaveBeenCalledWith(false);
    });

    test('should not enable click-through for non-desktop clicks', () => {
      interactionController.isDesktopShortcutClick.mockReturnValue(false);
      
      const mockInput = { x: 500, y: 500 };
      interactionController.handleMouseClick(mockInput);
      
      expect(mockWindow.setIgnoreMouseEvents).not.toHaveBeenCalledWith(true, { forward: true });
    });

    test('should not enable click-through when desktop protection is disabled', () => {
      interactionController.desktopProtectionEnabled = false;
      interactionController.isDesktopShortcutClick.mockReturnValue(true);
      
      const mockInput = { x: 50, y: 50 };
      interactionController.handleMouseClick(mockInput);
      
      expect(mockWindow.setIgnoreMouseEvents).not.toHaveBeenCalledWith(true, { forward: true });
    });
  });

  describe('cleanup', () => {
    beforeEach(() => {
      interactionController = new InteractionController(mockWindow);
    });

    test('should cleanup resources and event listeners', () => {
      interactionController.cleanup();
      
      expect(screen.removeListener).toHaveBeenCalledWith('display-metrics-changed', expect.any(Function));
      expect(mockWebContents.removeAllListeners).toHaveBeenCalledWith('before-input-event');
      expect(interactionController.window).toBeNull();
      expect(interactionController.desktopIconRegions).toEqual([]);
      expect(interactionController.systemUIRegions).toEqual([]);
      expect(interactionController.taskbarRegion).toBeNull();
    });

    test('should handle cleanup errors gracefully', () => {
      screen.removeListener.mockImplementation(() => {
        throw new Error('Test error');
      });
      
      expect(() => {
        interactionController.cleanup();
      }).not.toThrow();
    });
  });
});