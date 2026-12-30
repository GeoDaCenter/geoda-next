import {errorMessage} from '../shared/errorMessage.ts';
import {contextBridge, ipcRenderer} from 'electron';

function listen<T>(channel: 'stats'|'page', callback: (message: T)=>void) {
  const listener = (_: Electron.IpcRendererEvent, message: T) => callback(message);
  ipcRenderer.on(channel, listener);
  return () => {
    ipcRenderer.off(channel, listener);
  };
}

// A menu command may create the table before its first data page arrives.
type Tool = Parameters<Parameters<Window['geoTable']['onTool']>[0]>[0];
let pending: Tool | undefined, listener: ((id: Tool)=>void) | undefined;
ipcRenderer.on('table-tool', (_, id: Tool) => {
  if (listener) listener(id);
  else pending = id;
});
const bridge = {
  gridInit:()=>ipcRenderer.invoke('dialog-init'),
  closeGrid:()=>ipcRenderer.send('dialog-close'),
  encode:()=>ipcRenderer.send('table-encode'),
  onReview(callback) {
    ipcRenderer.on('preview-query',(event,args)=>{
      const [port]=event.ports;
      if(!port)return;
      try{port.postMessage({result:callback(args)})}
      catch(error){port.postMessage({error:errorMessage(error)})}
      finally{port.close()}
    });
  },
  onTool(callback) {
    listener = callback;
    if (pending) {
      const id = pending;
      pending = undefined;
      callback(id);
    }
    return () => { if (listener === callback) listener = undefined; };
  },
  verify: process.argv.includes('--verify-dom'),
  openWeights: epoch => ipcRenderer.send('table-open-weights',epoch),
  queryWeights: message => ipcRenderer.invoke('table-weights22',message),
  rates: message => ipcRenderer.invoke('table-rates',message),
  selectionFilter: message => ipcRenderer.invoke('table-selection-filter',message),
  calculator: message => ipcRenderer.invoke('table-calculator',message),
  textColumn: message => ipcRenderer.invoke('table-text-column',message),
  conversion: message => ipcRenderer.invoke('table-conversion',message),
  dependencies: epoch => ipcRenderer.invoke('table-dependencies',epoch),
  apply: message => ipcRenderer.invoke('table-apply', message),
  shapeOutput: message => ipcRenderer.invoke('table-shape-output',message),
  exportProject: message => ipcRenderer.invoke('table-project-copy',message),
  readDatabase:(epoch,input)=>ipcRenderer.invoke('database-read',epoch,input),
  createTable:message=>ipcRenderer.invoke('database-create',message),
  saveExport: message => ipcRenderer.invoke('table-export', message),
  async sql(message) {
    try {
      return await ipcRenderer.invoke('table-sql',message);
    } catch (e) {
      throw Error(errorMessage(e).replace(/^Error invoking remote method 'table-sql': (?:Error: )?/, ''));
    }
  },
  selectSlots: message => ipcRenderer.send('table-sql-select', message),
  onStats: (callback) => listen('stats', callback),
  onPage: (callback) => listen('page', callback),
  send: (message) => ipcRenderer.send('table-command', message),
} satisfies Window['geoTable'];
contextBridge.exposeInMainWorld('geoTable', bridge);

// Observe the actual committed DOM (including the selected state of every
// displayed key). The native recorder stamps this reply on its stdin thread.
if (process.argv.includes('--verify-dom')) {
  let delivered: string | undefined;
  const observer = new MutationObserver(() => {
    const body = document.querySelector<HTMLTableSectionElement>('tbody[data-rev]');
    const main = document.querySelector('main');
    if (!body || !main || body.dataset.rev !== main.dataset.rev || delivered === main.dataset.seq) return;
    delivered = main.dataset.seq;
    const flags = Array.from(body.rows, (row, i) => {
      if (row.dataset.key !== 'row:' + (i + 1)) return '?';
      return row.ariaSelected === 'true' ? '1' : row.ariaSelected === 'false' ? '0' : '?';
    }).join('');
    ipcRenderer.send('dom', delivered, flags);
  });
  observer.observe(document, { attributes: true, attributeFilter: ['data-rev', 'data-seq'], subtree: true });
}
