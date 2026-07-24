/**
 * Compta Pro — Electron Preload Script
 * Exposes a minimal, safe API surface to the renderer process via contextBridge.
 * contextIsolation: true + nodeIntegration: false enforced in main.js.
 */

const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('electronAPI', {
  /** Trigger a native Save As dialog */
  showSaveDialog: (options) => ipcRenderer.invoke('show-save-dialog', options),

  /** Write binary data to a file path returned by showSaveDialog */
  writeFile: (filePath, data) => ipcRenderer.invoke('write-file', { filePath, data }),

  /** Get the app version string */
  getAppVersion: () => ipcRenderer.invoke('get-app-version'),

  /** True when running inside Electron (renderer can use to show native features) */
  isElectron: true,
});
