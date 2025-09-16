const { app, BrowserWindow, screen, ipcMain } = require('electron');
const path = require('path');
const WallpaperWindowManager = require('./components/WallpaperWindowManager');
const ConfigurationManager = require('./config/ConfigurationManager');
const PlatformAdapterFactory = require('./platforms/PlatformAdapterFactory');

let mainWindow;
let wallpaperWindowManager;
let configManager;
let platformAdapter;

async function createWindow() {
  try {
    // Initialize configuration manager and load settings
    configManager = new ConfigurationManager();
    await configManager.loadConfig();

    // Create platform adapter for current platform
    platformAdapter = PlatformAdapterFactory.createForPlatform(process.platform);

    // Initialize wallpaper window manager
    wallpaperWindowManager = new WallpaperWindowManager(configManager, platformAdapter);

    // Create the main window using the new architecture
    mainWindow = await wallpaperWindowManager.createWallpaperWindow();

    // Load the application content
    const isDev = process.env.NODE_ENV === 'development';
    if (isDev) {
      mainWindow.loadURL('http://localhost:3000');
    } else {
      mainWindow.loadFile(path.join(__dirname, '../build/index.html'));
    }

    // Enable wallpaper mode if configured
    if (configManager.isWallpaperModeEnabled()) {
      await wallpaperWindowManager.enableWallpaperMode();
    }

    mainWindow.on('closed', () => {
      mainWindow = null;
      wallpaperWindowManager = null;
    });

  } catch (error) {
    console.error('Failed to create window:', error);
    // Fallback to basic window creation if new architecture fails
    await createFallbackWindow();
  }
}

async function createFallbackWindow() {
  console.log('Creating fallback window with basic configuration');
  
  const primaryDisplay = screen.getPrimaryDisplay();
  const { width, height } = primaryDisplay.bounds;

  mainWindow = new BrowserWindow({
    width: width,
    height: height,
    x: 0,
    y: 0,
    frame: false,
    transparent: true,
    alwaysOnTop: false,
    skipTaskbar: true,
    resizable: false,
    movable: false,
    minimizable: false,
    maximizable: false,
    closable: true,
    focusable: false,
    show: false,
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      enableRemoteModule: false,
      webSecurity: true,
      preload: path.join(__dirname, '../public/preload.js')
    }
  });

  const isDev = process.env.NODE_ENV === 'development';
  if (isDev) {
    mainWindow.loadURL('http://localhost:3000');
  } else {
    mainWindow.loadFile(path.join(__dirname, '../build/index.html'));
  }

  mainWindow.once('ready-to-show', () => {
    mainWindow.show();
    // Use lower() method safely - it may not exist on all platforms
    if (typeof mainWindow.lower === 'function') {
      mainWindow.lower();
    }
    mainWindow.setAlwaysOnTop(false);
    mainWindow.setIgnoreMouseEvents(false);
  });

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

// Enhanced error handling for app lifecycle events
app.whenReady().then(async () => {
  try {
    await createWindow();
    
    // Set up screen change error handling after app is ready
    screen.on('display-added', async () => {
      try {
        if (wallpaperWindowManager) {
          await wallpaperWindowManager.handleScreenChanges();
        }
      } catch (error) {
        console.error('Error handling display addition:', error);
        logError('Display addition handling failed', error);
      }
    });

    screen.on('display-removed', async () => {
      try {
        if (wallpaperWindowManager) {
          await wallpaperWindowManager.handleScreenChanges();
        }
      } catch (error) {
        console.error('Error handling display removal:', error);
        logError('Display removal handling failed', error);
      }
    });

    screen.on('display-metrics-changed', async () => {
      try {
        if (wallpaperWindowManager) {
          await wallpaperWindowManager.handleScreenChanges();
        }
      } catch (error) {
        console.error('Error handling display metrics change:', error);
        logError('Display metrics change handling failed', error);
      }
    });
    
  } catch (error) {
    console.error('Critical error during app initialization:', error);
    logError('App initialization failed', error);
    
    // Attempt recovery by creating fallback window
    try {
      await createFallbackWindow();
    } catch (fallbackError) {
      console.error('Fallback window creation also failed:', fallbackError);
      logError('Fallback window creation failed', fallbackError);
      app.quit();
    }
  }
});

app.on('window-all-closed', () => {
  try {
    // Clean up resources before quitting
    if (wallpaperWindowManager) {
      wallpaperWindowManager.cleanup();
    }
    if (configManager) {
      configManager.cleanup();
    }
    
    if (process.platform !== 'darwin') {
      app.quit();
    }
  } catch (error) {
    console.error('Error during app cleanup:', error);
    logError('App cleanup failed', error);
    app.quit(); // Force quit even if cleanup fails
  }
});

app.on('activate', async () => {
  try {
    if (BrowserWindow.getAllWindows().length === 0) {
      await createWindow();
    }
  } catch (error) {
    console.error('Error during app activation:', error);
    logError('App activation failed', error);
    
    // Try fallback window creation
    try {
      await createFallbackWindow();
    } catch (fallbackError) {
      console.error('Fallback activation failed:', fallbackError);
      logError('Fallback activation failed', fallbackError);
    }
  }
});

// Handle uncaught exceptions and unhandled rejections
process.on('uncaughtException', (error) => {
  console.error('Uncaught Exception:', error);
  logError('Uncaught Exception', error);
  
  // Attempt graceful shutdown
  try {
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.close();
    }
  } catch (cleanupError) {
    console.error('Error during emergency cleanup:', cleanupError);
  }
  
  process.exit(1);
});

process.on('unhandledRejection', (reason, promise) => {
  console.error('Unhandled Rejection at:', promise, 'reason:', reason);
  logError('Unhandled Rejection', reason);
});

// Enhanced logging function for debugging platform-specific issues
function logError(context, error) {
  const timestamp = new Date().toISOString();
  const platform = process.platform;
  const arch = process.arch;
  const electronVersion = process.versions.electron;
  
  const logEntry = {
    timestamp,
    context,
    platform,
    arch,
    electronVersion,
    error: {
      message: error.message,
      stack: error.stack,
      name: error.name
    }
  };
  
  // Log to console with structured format
  console.error(`[${timestamp}] ${context} on ${platform}:`, error);
  
  // In production, you might want to write to a log file or send to a logging service
  if (process.env.NODE_ENV === 'production') {
    // TODO: Implement file logging or remote logging service
    // writeToLogFile(logEntry);
  }
}

// IPC handlers for renderer process error reporting
ipcMain.handle('report-renderer-error', async (event, errorData) => {
  try {
    logError('Renderer Process Error', new Error(errorData.message));
    
    // Attempt to recover from renderer errors
    if (wallpaperWindowManager && errorData.critical) {
      console.log('Attempting to recover from critical renderer error');
      await wallpaperWindowManager.disableWallpaperMode();
      await wallpaperWindowManager.enableWallpaperMode();
    }
    
    return { success: true };
  } catch (error) {
    console.error('Failed to handle renderer error:', error);
    logError('IPC error handler failed', error);
    return { success: false, error: error.message };
  }
});

// IPC handlers for wallpaper settings management
ipcMain.handle('get-wallpaper-settings', async () => {
  try {
    if (!configManager) {
      throw new Error('Configuration manager not initialized');
    }
    
    const config = configManager.getConfig();
    return {
      enabled: config.enabled || false,
      clickThrough: config.clickThrough || false,
      showInTaskbar: config.showInTaskbar || false,
      autoStart: config.autoStart || false
    };
  } catch (error) {
    console.error('Failed to get wallpaper settings:', error);
    logError('Get wallpaper settings failed', error);
    throw error;
  }
});

ipcMain.handle('update-wallpaper-settings', async (event, newSettings) => {
  try {
    if (!configManager || !wallpaperWindowManager) {
      throw new Error('Managers not initialized');
    }
    
    // Validate settings
    const validatedSettings = {
      enabled: Boolean(newSettings.enabled),
      clickThrough: Boolean(newSettings.clickThrough),
      showInTaskbar: Boolean(newSettings.showInTaskbar),
      autoStart: Boolean(newSettings.autoStart)
    };
    
    // Update configuration
    await configManager.updateConfig(validatedSettings);
    
    // Apply wallpaper mode changes immediately
    if (validatedSettings.enabled) {
      await wallpaperWindowManager.enableWallpaperMode();
    } else {
      await wallpaperWindowManager.disableWallpaperMode();
    }
    
    // Update taskbar visibility
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.setSkipTaskbar(!validatedSettings.showInTaskbar);
    }
    
    return { success: true };
  } catch (error) {
    console.error('Failed to update wallpaper settings:', error);
    logError('Update wallpaper settings failed', error);
    return { success: false, error: error.message };
  }
});



// Export main window instance and managers for other modules
module.exports = { 
  mainWindow, 
  wallpaperWindowManager, 
  configManager, 
  platformAdapter,
  logError 
};