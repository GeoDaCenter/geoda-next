const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('geo', {
  onSelection: (callback) => ipcRenderer.on('stats', (_, state) => callback(state)),
  onCsv: (callback) => ipcRenderer.on('csv', (_, prefix) => callback(prefix)),
  confirmCsv: (options) => ipcRenderer.send('csv-confirm', options),
  onSaved: (callback) => ipcRenderer.on('saved', () => callback()),
  layer: (epoch, edit) => ipcRenderer.send('layer', epoch, edit),
  ready: () => ipcRenderer.send('ready'),
  committed: (revision, selected) => ipcRenderer.send('commit', revision, selected),
  theme: (epoch, settings) => ipcRenderer.send('theme', epoch, settings),
  action: (name, epoch, base) => ipcRenderer.send('action', name, epoch, base),
});
