import {errorMessage} from '../shared/errorMessage.ts';
import {contextBridge, ipcRenderer} from 'electron';
const bridge = {
  sourceMap:(epoch,version,field)=>ipcRenderer.send('co-source-map',epoch,version,field),
  mapWindow:(epoch,version,role,model,reopen)=>ipcRenderer.send('study-map-window',epoch,version,role,model,reopen),
  mapReady:(epoch,version)=>ipcRenderer.send('study-map-ready',epoch,version),
  infer:(epoch,version,action)=>ipcRenderer.invoke('lisa-infer',epoch,version,action),
  onInference(callback){
    const listener=async(event: Electron.IpcRendererEvent,action: string)=>{
      const [port]=event.ports;
      if(!port)return;
      try{port.postMessage({result:await callback(action)})}
      catch(error){port.postMessage({error:errorMessage(error)})}
      finally{port.close()}
    };
    ipcRenderer.on('lisa-parent',listener);
    return ()=>{ipcRenderer.removeListener('lisa-parent',listener)};
  },
  onLisaMap(callback){
    ipcRenderer.on('lisa-map',async(event,args)=>{
      const [port]=event.ports;
      if(!port)return;
      try{port.postMessage({result:await callback(args)})}
      catch(error){port.postMessage({error:errorMessage(error)})}
      finally{port.close()}
    });
  },
  async query(epoch, spec) {
    try {
      return await ipcRenderer.invoke('study-query', epoch, spec);
    } catch (error) {
      // Keep the computation's validation message identical to Web.
      throw new Error(errorMessage(error).replace(/^Error invoking remote method 'study-query': (?:Error: )?/, ''));
    }
  },
  copyImage:bytes=>ipcRenderer.invoke('copy-map-image',bytes),
  encodeTime:options=>ipcRenderer.invoke('time-encode',options),
  saveReport:options=>ipcRenderer.invoke('study-report',options),
  createTimeTable:options=>ipcRenderer.invoke('database-create',options),
  saveTime:options=>ipcRenderer.invoke('time-export',options),
  savePairCsv:options=>ipcRenderer.invoke('pair-export',options),
  savePlot:options=>ipcRenderer.invoke('plot-export',options),
  saveLisa:options=>ipcRenderer.invoke('lisa-export',options),
  saveClassification: options=>ipcRenderer.invoke('classification-export',options),
  saveShape: options=>ipcRenderer.invoke('shape-export',options),
  record:(epoch,version,fields,options,summary)=>ipcRenderer.send('study-settings',epoch,version,fields,options,summary),
  brush: (epoch, brush) => ipcRenderer.send('study-brush', epoch, brush),
  subscribe: (callback) => {
    ipcRenderer.on('study-state', (_, s) => callback(s));
    ipcRenderer.send('study-ready');
  },
} satisfies Window['study'];
contextBridge.exposeInMainWorld('study', bridge);
