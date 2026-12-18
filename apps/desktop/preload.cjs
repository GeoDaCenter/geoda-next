const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('geo', {
  onSelection: (callback) => ipcRenderer.on('stats', (_, state) => callback(state)),
  ready: () => ipcRenderer.send('ready'),
  committed: (revision, selected) => ipcRenderer.send('commit', revision, selected),
  action: (name, epoch, base) => ipcRenderer.send('action', name, epoch, base),
});
