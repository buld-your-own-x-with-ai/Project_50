const { app, BrowserWindow, screen, ipcMain } = require('electron');
const path = require('path');

let mainWindow;

function createWindow() {
  const primaryDisplay = screen.getPrimaryDisplay();
  const { width, height } = primaryDisplay.bounds; // 使用 bounds 而不是 workAreaSize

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
    show: false, // 先不显示
    webPreferences: {
      nodeIntegration: true,
      contextIsolation: false,
      enableRemoteModule: true,
      webSecurity: false
    }
  });

  // 确保窗口位于桌面背景层
  if (process.platform === 'darwin') {
    // macOS 特定设置
    mainWindow.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });
    // 使用数字级别而不是字符串
    try {
      mainWindow.setLevel(-1); // 桌面级别
    } catch (error) {
      console.log('无法设置窗口级别:', error.message);
    }
  } else if (process.platform === 'win32') {
    // Windows 特定设置
    mainWindow.setSkipTaskbar(true);
  }

  const isDev = process.env.NODE_ENV === 'development';

  if (isDev) {
    mainWindow.loadURL('http://localhost:3000');
    // 开发模式下可以开启开发者工具，但不要自动打开
    // mainWindow.webContents.openDevTools();
  } else {
    mainWindow.loadFile(path.join(__dirname, '../build/index.html'));
  }

  // 窗口加载完成后显示并设置为背景
  mainWindow.once('ready-to-show', () => {
    mainWindow.show();
    mainWindow.lower(); // 移动到最底层
    mainWindow.setAlwaysOnTop(false);

    // 让窗口可以接收鼠标事件（用户可以与日历交互）
    mainWindow.setIgnoreMouseEvents(false);
  });

  mainWindow.on('closed', () => {
    mainWindow = null;
  });

  // 阻止窗口被移动或调整大小
  mainWindow.on('move', (e) => {
    e.preventDefault();
    mainWindow.setPosition(0, 0);
  });

  mainWindow.on('resize', (e) => {
    e.preventDefault();
    mainWindow.setSize(width, height);
  });
}

app.whenReady().then(createWindow);

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

app.on('activate', () => {
  if (BrowserWindow.getAllWindows().length === 0) {
    createWindow();
  }
});

// 导出主窗口实例以供其他模块使用
module.exports = { mainWindow };