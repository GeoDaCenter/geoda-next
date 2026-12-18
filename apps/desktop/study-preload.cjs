const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('study', {
  query: (epoch, spec) => ipcRenderer.invoke('study-query', epoch, spec),
  brush: (epoch, brush) => ipcRenderer.send('study-brush', epoch, brush),
  subscribe: (callback) => {
    ipcRenderer.on('study-state', (_, s) => callback(s));
    ipcRenderer.send('study-ready');
  },
});
