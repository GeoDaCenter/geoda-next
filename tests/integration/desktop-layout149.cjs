// Electron integration. Feed the two map gestures at the native host's
// line protocol boundary. The renderer, IPC and map updates are real.
const {app,BrowserWindow,dialog}=require('electron');
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const cp=require('node:child_process'),spawn=cp.spawn;
const tmp=fs.mkdtempSync(path.join(require('node:os').tmpdir(),'gda149-'));
app.setPath('userData',tmp);
let native,stats;
cp.spawn=(bin,...args)=>{
  const p=spawn(bin,...args);
  if(bin.endsWith('/geoda-winit'))native=p;
  return p;
};
app.on('web-contents-created',(_,wc)=>{
  const send=wc.send.bind(wc);
  wc.send=(id,...args)=>{
    if(id==='stats')stats=args[0];
    return send(id,...args);
  };
  wc.on('console-message',(_,level,msg)=>{if(level>=2)console.error(msg)});
});
dialog.showErrorBox=(title,error)=>{throw Error(title+' '+error)};
require('../../apps/desktop/main.cjs');
const page=kind=>BrowserWindow.getAllWindows().find(w=>w.webContents.getURL().endsWith('/index.html'+(kind?'?dialog='+kind:'')));
const js=(w,code)=>w.webContents.executeJavaScript(code);
async function wait(f,name){
  for(let i=0;i<350;i++){
    const value=await f();
    if(value)return value;
    await new Promise(r=>setTimeout(r,25));
  }
  throw Error('Timeout '+name+' '+BrowserWindow.getAllWindows().map(w=>w.webContents.getURL()));
}
const ready=(kind,sel)=>wait(async()=>{
  const w=page(kind);
  return w?.isVisible()&&!w.webContents.isLoading()&&await js(w,'!!document.querySelector('+JSON.stringify(sel)+')')&&w;
},sel);
const click=(w,s)=>js(w,'document.querySelector('+JSON.stringify(s)+').click()');
async function run(){
  const toolbar=await ready(null,'[data-tool=OPEN]:enabled');
  const before=toolbar.getBounds();
  const open=async()=>{
    await click(toolbar,'[data-tool=OPEN]');
    const w=await ready('connect','[data-sample=Oaxaca]');
    assert.equal(w.getParentWindow(),toolbar);
    assert.equal(w.getTitle(),'Connect to Data Source');
    assert.deepEqual(toolbar.getBounds(),before);
    assert.equal(await js(toolbar,'!!document.querySelector("#connect-source")'),false);
    assert.equal(await js(w,'getComputedStyle(document.querySelector(".co-title")).display'),'none');
    return w;
  };
  const file=path.join(tmp,'points.csv');
  fs.writeFileSync(file,'id,x,y\n1,1,2\n2,4,5\n');
  dialog.showOpenDialog=async()=>({canceled:false,filePaths:[file]});
  await click(await open(),'#connect-file');
  const csv=await ready('csv','#csv-cancel');
  assert.deepEqual(toolbar.getBounds(),before);
  await click(csv,'#csv-cancel');
  await wait(()=>!page('csv')&&!page('connect'),'cancel CSV');
  await click(await open(),'[data-sample=Oaxaca]');
  await wait(()=>!page('connect')&&stats?.rows===570,'sample');
  const epoch=stats.epoch,selected=stats.selected;
  const tool=id=>native.stdout.emit('data',Buffer.from('GEODA_MAP_TOOL '+JSON.stringify({id,epoch,index:1})+'\n'));
  tool('legendClick');
  tool('legendOptions');
  const options=await ready('legend','#legend-apply');
  assert.equal(await js(options,'document.querySelector("#legend-fill").value'),stats.theme.legend[1].color.toLowerCase());
  await js(options,`const color=document.querySelector('#legend-fill');
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(color,'#a03075');
    color.dispatchEvent(new Event('input',{bubbles:true}));`);
  await click(options,'#legend-apply');
  await wait(()=>!page('legend')&&stats.theme.legend[1].color.toLowerCase()==='#a03075','legend style');
  assert.equal(stats.selected,selected);
  tool('legendClick');
  await wait(()=>stats.selected===stats.theme.legend[1].count,'class selection');
  console.log('PASS',before,'CSV cancel, sample',stats.rows,'legend',stats.theme.legend[1].color,'selected',stats.selected);
  toolbar.close();
}
run().catch(e=>{console.error(e);app.exit(1)});
