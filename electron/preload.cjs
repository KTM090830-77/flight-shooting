'use strict';

const {contextBridge, ipcRenderer} = require('electron');

const desktopApp = Object.freeze({
  isElectron: true,
  platform: process.platform,
  getInfo: () => ipcRenderer.invoke('desktop:get-info'),
  toggleFullscreen: () => ipcRenderer.invoke('desktop:toggle-fullscreen'),
  setFullscreen: (enabled) => ipcRenderer.invoke('desktop:set-fullscreen', Boolean(enabled)),
  quit: () => ipcRenderer.invoke('desktop:quit'),
  selectBgmFolder: () => ipcRenderer.invoke('desktop:select-bgm-folder'),
  scanBgmFolder: () => ipcRenderer.invoke('desktop:scan-bgm-folder'),
  clearBgmFolder: () => ipcRenderer.invoke('desktop:clear-bgm-folder'),
  openBgmFolder: () => ipcRenderer.invoke('desktop:open-bgm-folder'),
  mpGetLocalIps: () => ipcRenderer.invoke('desktop:mp-get-local-ips'),
  mpHostStart: (port) => ipcRenderer.invoke('desktop:mp-host-start', port),
  mpHostStop: () => ipcRenderer.invoke('desktop:mp-host-stop'),
  onFullscreenChange: (callback) => {
    if (typeof callback !== 'function') return () => {};
    const listener = (_event, isFullscreen) => callback(Boolean(isFullscreen));
    ipcRenderer.on('desktop:fullscreen-changed', listener);
    return () => {
      ipcRenderer.removeListener('desktop:fullscreen-changed', listener);
    };
  },
});

contextBridge.exposeInMainWorld('desktopApp', desktopApp);
