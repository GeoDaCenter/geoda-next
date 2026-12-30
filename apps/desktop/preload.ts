import {contextBridge, ipcRenderer, webUtils} from 'electron';
ipcRenderer.on('map-options',(_,id)=>window.dispatchEvent(new CustomEvent('geoda-map-options',{detail:id})));
const bridge = {
  mapAlpha:value=>ipcRenderer.send('map-alpha',value),
  tableDigits:value=>ipcRenderer.send('table-digits',value),
  mapLanguage:code=>ipcRenderer.send('map-language',code),
  appearance:choice=>ipcRenderer.send('appearance',choice),
  drop: (file,epoch) => {
    const source=webUtils.getPathForFile(file);
    if(!source)throw Error('Drop a local file.');
    ipcRenderer.send('open-drop',source,epoch);
  },
  recent: (epoch,action,id)=>ipcRenderer.invoke('recent-file',epoch,action,id),
  webFile: (epoch,bytes,classic)=>ipcRenderer.invoke('web53',epoch,bytes,classic),
  packageFile: (epoch,bytes,layer,kind)=>ipcRenderer.invoke('package45',epoch,bytes,layer,kind),
  practice: (name,epoch) => /\.(?:gpkg|gda)$/.test(name)
    ?ipcRenderer.invoke('practice-database',name,epoch):ipcRenderer.send('open-practice',name,epoch),
  sample: (name, epoch) => ipcRenderer.send('open-sample', name, epoch),
  openStudy: (kind,facet) => ipcRenderer.send('open-study', kind,facet),
  runAnalysis: (epoch, config) => ipcRenderer.invoke('run-analysis', epoch, config),
  onProgress: (callback) => ipcRenderer.on('analysis-progress', (_, v) => callback(v)),
  onAnalysis: (callback) => ipcRenderer.on('analysis', (_, report) => callback(report)),
  imageDialog:(epoch,view)=>ipcRenderer.send('image-dialog',epoch,view),
  spatial: (epoch, op, config) => ipcRenderer.send('spatial', epoch, op, config),
  onSelection: (callback) => ipcRenderer.on('stats', (_, state) => callback(state)),
  projectInfo: epoch=>ipcRenderer.invoke('project-information',epoch),
  connect: entry=>ipcRenderer.send('connect-window',entry),
  onConnect: callback => ipcRenderer.on('connect-source', (_, entry) => callback(entry)),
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
} satisfies Required<Pick<Window['geo'],
  'mapAlpha' | 'tableDigits' | 'mapLanguage' | 'appearance' | 'drop' |
  'recent' | 'webFile' | 'packageFile' | 'practice' | 'sample' |
  'openStudy' | 'runAnalysis' | 'onProgress' | 'onAnalysis' | 'imageDialog' |
  'spatial' | 'onSelection' | 'projectInfo' | 'connect' | 'onConnect' |
  'onSaving' | 'onSaved' | 'layer' | 'copyImage' | 'onTiles' |
  'mapFrame' | 'mapImage' | 'saveImage' | 'ready' | 'committed' |
  'theme' | 'action'
>>;
contextBridge.exposeInMainWorld('geo', bridge);
