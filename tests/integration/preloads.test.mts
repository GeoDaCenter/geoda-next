import {tableCommand} from '../../apps/desktop/table-command.mts';
import assert from 'node:assert/strict';
import {EventEmitter} from 'node:events';
import test from 'node:test';
import {runInNewContext} from 'node:vm';
import {buildSync} from 'esbuild';

type Bridge = Record<string, (...args: unknown[]) => unknown>;

// The Electron sandbox only supplies the electron module. Any unbundled
// dependency, ESM import or exposed raw ipcRenderer fails this harness.
function load(name: string, namespace: string) {
  const {outputFiles} = buildSync({
    entryPoints: ['apps/desktop/'+name+'.ts'], bundle: true, write: false,
    format: 'cjs', platform: 'node', external: ['electron'],
  });
  const calls: unknown[][] = [];
  const ipcRenderer = Object.assign(new EventEmitter(), {
    send(...args: unknown[]) {calls.push(args)},
    async invoke(...args: unknown[]) {calls.push(args);return 'reply'},
  });
  let exposed: Bridge | undefined;
  const contextBridge = {
    exposeInMainWorld(key: string, bridge: Bridge) {
      assert.equal(key,namespace);
      assert.equal(exposed,undefined);
      assert(!Object.values(bridge).includes(ipcRenderer.send));
      assert(!Object.values(bridge).includes(ipcRenderer.invoke));
      assert(!Object.hasOwn(bridge,'ipcRenderer'));
      exposed=bridge;
    },
  };
  runInNewContext(outputFiles[0]!.text,{
    process:{argv:[]},
    require(id: string) {
      assert.equal(id,'electron');
      return {contextBridge,ipcRenderer,webUtils:{getPathForFile:()=>'/selected.csv'}};
    },
  });
  assert(exposed);
  function invoke(method: string,...args: unknown[]) {
    const fn=exposed?.[method];
    assert.equal(typeof fn,'function',method);
    return fn!(...args);
  }
  return {calls,ipcRenderer,invoke};
}

test('Toolbar and dialog bridges keep their distinct commands and payload order',async()=>{
  const toolbar=load('preload','geo'),dialog=load('dialog-preload','geo');
  toolbar.invoke('openStudy','regression',3);
  toolbar.invoke('drop',{},'10');
  dialog.invoke('openStudy');
  assert.equal(await dialog.invoke('browse','10','project',true),'reply');
  assert.deepEqual(toolbar.calls,[['open-study','regression',3],['open-drop','/selected.csv','10']]);
  assert.deepEqual(dialog.calls,[['legend-action','categories'],['connect-browse','10','project',true]]);
});

test('Table buffers a menu command and removes page listeners',async()=>{
  const {ipcRenderer,invoke,calls}=load('table-preload','geoTable');
  const received: unknown[]=[];
  const push=(value: unknown)=>received.push(value);
  ipcRenderer.emit('table-tool',{},'merge');
  const stop=invoke('onTool',push);
  assert(typeof stop==='function');
  stop();
  ipcRenderer.emit('table-tool',{},'join');
  const unsubscribe=invoke('onPage',push);
  ipcRenderer.emit('page',{},42);
  assert(typeof unsubscribe==='function');
  unsubscribe();
  ipcRenderer.emit('page',{},43);
  assert.deepEqual(received,['merge',42]);
  const request={epoch:'2',field:'city'};
  assert.equal(await invoke('textColumn',request),'reply');
  assert.deepEqual(calls,[['table-text-column',request]]);
});

test('Study subscribes before ready and closes a failed inference reply port',async()=>{
  const {ipcRenderer,invoke,calls}=load('study-preload','study');
  invoke('subscribe',()=>{});
  assert.equal(ipcRenderer.listenerCount('study-state'),1);
  assert.deepEqual(calls,[['study-ready']]);
  const stop=invoke('onInference',()=>{throw Error('stale analysis')});
  const messages: unknown[]=[];
  const closed=Promise.withResolvers<void>();
  const port={postMessage:(v: unknown)=>messages.push(v),close:()=>closed.resolve()};
  ipcRenderer.emit('lisa-parent',{ports:[port]},'refresh');
  await closed.promise;
  assert.equal(JSON.stringify(messages),'[{"error":"stale analysis"}]');
  assert(typeof stop==='function');
  stop();
  assert.equal(ipcRenderer.listenerCount('lisa-parent'),0);
});

test('Native table IPC strips unrelated fields and rejects invalid revisions and page limits',()=>{
  const epoch='18446744073709551615';
  const page={op:'page',epoch,request:0,start:0,limit:100,desc:false,sort:null};
  assert.deepEqual(tableCommand({...page,path:'/ignored'}),page);
  for(const bad of [0,1,'01','-1','18446744073709551616'])assert.equal(tableCommand({...page,epoch:bad}),undefined);
  for(const limit of [0,-1,101,1.5])assert.equal(tableCommand({...page,limit}),undefined);
  assert.equal(tableCommand({...page,front:'3',sort:0}),undefined);
  const rows={op:'rows',epoch,base:'5',mode:'add',keys:['a']};
  assert.deepEqual(tableCommand(rows),rows);
  assert.equal(tableCommand({...rows,keys:['中'.repeat(43)]}),undefined);
  assert.equal(tableCommand({...rows,mode:'open'}),undefined);
  const view={start:0,sort:0,desc:true,order:[0],hidden:[],widths:{0:90}};
  assert.deepEqual(tableCommand({op:'tableview',epoch,view:{...view,filename:'x'}}),{op:'tableview',epoch,view});
  assert.equal(tableCommand({op:'tableview',epoch,view:{...view,widths:{path:90}}}),undefined);
  assert.equal(tableCommand({op:'open',epoch}),undefined);
});
