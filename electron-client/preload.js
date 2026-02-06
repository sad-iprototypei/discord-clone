const { contextBridge, ipcRenderer } = require('electron');

// Expose protected methods that allow the renderer process to use
// the ipcRenderer without exposing the entire object
contextBridge.exposeInMainWorld('electronAPI', {
  // Window controls
  minimizeWindow: () => ipcRenderer.invoke('window-minimize'),
  maximizeWindow: () => ipcRenderer.invoke('window-maximize'),
  closeWindow: () => ipcRenderer.invoke('window-close'),
  isMaximized: () => ipcRenderer.invoke('window-is-maximized'),
  
  // API Configuration
  getApiConfig: () => ipcRenderer.invoke('get-api-config'),
  
  // Platform info
  platform: process.platform,
  
  // Version info
  versions: {
    node: process.versions.node,
    electron: process.versions.electron,
    chrome: process.versions.chrome
  }
});

// Listen for window state changes
window.addEventListener('DOMContentLoaded', () => {
  // Add custom title bar controls if needed
  const titleBar = document.getElementById('title-bar');
  if (titleBar) {
    titleBar.style.display = 'flex';
  }
});
