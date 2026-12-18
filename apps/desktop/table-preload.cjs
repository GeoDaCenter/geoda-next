const { contextBridge, ipcRenderer } = require('electron');

function listen(channel, callback) {
  const listener = (_, message) => callback(message);
  ipcRenderer.on(channel, listener);
  return () => {
    ipcRenderer.off(channel, listener);
  };
}

contextBridge.exposeInMainWorld('geoTable', {
  onStats: (callback) => listen('stats', callback),
  onPage: (callback) => listen('page', callback),
  send: (message) => ipcRenderer.send('table-command', message),
});
