const { contextBridge, ipcRenderer } = require('electron');

// Expose protected methods that allow the renderer process to use
// the ipcRenderer without exposing the entire object
contextBridge.exposeInMainWorld('electronAPI', {
  // Wallpaper settings methods
  getWallpaperSettings: () => ipcRenderer.invoke('get-wallpaper-settings'),
  updateWallpaperSettings: (settings) => ipcRenderer.invoke('update-wallpaper-settings', settings),
  
  // Error reporting
  reportRendererError: (errorData) => ipcRenderer.invoke('report-renderer-error', errorData),
  
  // Platform information
  getPlatform: () => process.platform,
  getVersion: () => process.versions.electron
});