const { contextBridge, ipcRenderer, webUtils } = require('electron');
ipcRenderer.on('map-options',(_,id)=>window.dispatchEvent(new CustomEvent('geoda-map-options',{detail:id})));
contextBridge.exposeInMainWorld('geo', {
  drop: (file,epoch) => {
    const source=webUtils.getPathForFile(file);
    if(!source)throw Error('Drop a local file.');
    ipcRenderer.send('open-drop',source,epoch);
  },
  recent: (epoch,action,id)=>ipcRenderer.invoke('recent-file',epoch,action,id),
  webFile: (epoch,bytes,classic)=>ipcRenderer.invoke('web53',epoch,bytes,classic),
  packageFile: (epoch,bytes,layer)=>ipcRenderer.invoke('package45',epoch,bytes,layer),
  practice: (name,epoch) => /\.(?:gpkg|gda)$/.test(name)
    ?ipcRenderer.invoke('practice-database',name,epoch):ipcRenderer.send('open-practice',name,epoch),
  sample: (name, epoch) => ipcRenderer.send('open-sample', name, epoch),
  openStudy: (kind,facet) => ipcRenderer.send('open-study', kind,facet),
  runAnalysis: (epoch, config) => ipcRenderer.invoke('run-analysis', epoch, config),
  onProgress: (callback) => ipcRenderer.on('analysis-progress', (_, v) => callback(v)),
  onAnalysis: (callback) => ipcRenderer.on('analysis', (_, report) => callback(report)),
  expandSpatial: (open) => ipcRenderer.send('spatial-expand', open),
  spatial: (epoch, op, config) => ipcRenderer.send('spatial', epoch, op, config),
  onSelection: (callback) => ipcRenderer.on('stats', (_, state) => callback(state)),
  projectInfo: epoch=>ipcRenderer.invoke('project-information',epoch),
  onConnect: callback => ipcRenderer.on('connect-source', (_, entry) => callback(entry)),
  onCsv: (callback) => ipcRenderer.on('csv', (_, prefix) => callback(prefix)),
  readSheet: (sheet) => ipcRenderer.invoke('csv-sheet',sheet),
  confirmCsv: (options) => ipcRenderer.send('csv-confirm', options),
  onSaving: callback => ipcRenderer.on('saving',(_,busy)=>callback(busy)),
  onSaved: (callback) => ipcRenderer.on('saved', () => callback()),
  layer: (epoch, edit) => ipcRenderer.send('layer', epoch, edit),
  copyImage: bytes => ipcRenderer.invoke('copy-map-image',bytes),
  onTiles: callback=>ipcRenderer.on('enable-tiles',(_,epoch)=>callback(epoch)),
  mapFrame: (...args)=>ipcRenderer.send('map-frame',...args),
  mapImage: epoch => ipcRenderer.invoke('map-image',epoch),
  saveImage: options => ipcRenderer.invoke('map-export',options),
  ready: () => ipcRenderer.send('ready'),
  committed: (revision, selected) => ipcRenderer.send('commit', revision, selected),
  theme: (epoch, settings) => ipcRenderer.send('theme', epoch, settings),
  action: (name, epoch, base, fileType) => ipcRenderer.send('action', name, epoch, base, fileType),
});
