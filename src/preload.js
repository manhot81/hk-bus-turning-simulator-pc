const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('busSimDesktop', {
  isDesktop: true,
  loadProfile: () => ipcRenderer.invoke('profile:load'),
  saveProfile: (profile) => ipcRenderer.invoke('profile:save', profile),
  getAppInfo: () => ipcRenderer.invoke('app:info'),
  toggleFullscreen: () => ipcRenderer.invoke('app:toggleFullscreen')
});
