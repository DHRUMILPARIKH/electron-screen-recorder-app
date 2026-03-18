const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('electronAPI', {
  getSources: () => ipcRenderer.invoke('get-sources'),
  selectSource: (sourceId) => ipcRenderer.invoke('select-source', sourceId),
  saveVideo: (buffer) => ipcRenderer.invoke('save-video', buffer),
  openRecordingsFolder: () => ipcRenderer.invoke('open-recordings-folder'),
  getRecordingsPath: () => ipcRenderer.invoke('get-recordings-path'),
});
