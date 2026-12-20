const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('study', {
  async query(epoch, spec) {
    try {
      return await ipcRenderer.invoke('study-query', epoch, spec);
    } catch (error) {
      // Keep the computation's validation message identical to Web.
      throw new Error(error.message.replace(/^Error invoking remote method 'study-query': (?:Error: )?/, ''));
    }
  },
  saveClassification: options=>ipcRenderer.invoke('classification-export',options),
  saveShape: options=>ipcRenderer.invoke('shape-export',options),
  record:(epoch,version,fields,options,summary)=>ipcRenderer.send('study-settings',epoch,version,fields,options,summary),
  brush: (epoch, brush) => ipcRenderer.send('study-brush', epoch, brush),
  subscribe: (callback) => {
    ipcRenderer.on('study-state', (_, s) => callback(s));
    ipcRenderer.send('study-ready');
  },
});
