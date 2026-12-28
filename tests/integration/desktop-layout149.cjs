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
  if(process.argv.includes('--basemap')){
    await click(await open(),'[data-sample=Carjackings]');
    await wait(()=>stats?.rows===1412&&!page('connect'),'map');
    const epoch=stats.epoch, original=native;
    const choose=id=>{
      const proto=require('electron').Menu.prototype, popup=proto.popup;
      try{
        proto.popup=function(){
          assert.equal(this.getMenuItemById('base-transparency').enabled,!!stats.project.baseMap);
          this.getMenuItemById('base-'+id).click();
        };
        native.stdout.emit('data',Buffer.from('GEODA_MAP_TOOL '+JSON.stringify({id:'baseOptions',epoch})+'\n'));
      }finally{proto.popup=popup}
    };
    choose('atlas');
    await wait(()=>stats.project.baseMap?.source==='atlas','quick choice');
    choose('transparency');
    await click(await ready('basemap','#base36-slider'),'#base36-apply');
    await wait(()=>!page('basemap'),'live close');
    choose('config');
    await click(await ready('basemap','#base36-source'),'#base36 footer button');
    await wait(()=>!page('basemap'),'config cancel');
    choose('none');
    await wait(()=>!stats.project.background,'hide');
    assert.deepEqual(toolbar.getBounds(),before);
    assert.equal(native,original);
    assert.equal(native.exitCode,null);
    assert.equal(stats.epoch,epoch);
    console.log('PASS native quick choices, live slider, config cancel and toolbar bounds');
    toolbar.close();
    return;
  }
  if(process.argv.includes('--selection')){
    await click(await open(),'[data-sample=Carjackings]');
    await wait(()=>stats?.rows===1412&&!page('connect'),'point sample');
    const epoch=stats.epoch;
    const camera=stats.project.camera,revision=stats.selectionRev;
    for(const id of ['pan','zoomIn','zoomOut','select']){
      native.stdout.emit('data',Buffer.from('GEODA_MAP_TOOL '+JSON.stringify({id,epoch})+'\n'));
      await wait(()=>(stats.project.mapTool??'select')===id,id);
      assert.deepEqual(stats.project.camera,camera);
      assert.equal(stats.selectionRev,revision);
    }
    for(const [id,count] of [['invert',1412],['clear',0],['undo',1412]]){
      const base=stats.selectionRev;
      native.stdout.emit('data',Buffer.from('GEODA_MAP_TOOL '+JSON.stringify({id,epoch,base})+'\n'));
      await wait(()=>stats.selectionRev!==base&&stats.selected===count,id);
    }
    assert.equal(await js(toolbar,"!!document.querySelector('#UNDO,#INVERT,#CLEAR,header small,main>section')"),false);
    assert.deepEqual(toolbar.getBounds(),before);
    console.log('PASS map selection and toolbar separation',stats.selected);
    toolbar.close();
    return;
  }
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
  function openBase(){
    const proto=require('electron').Menu.prototype, popup=proto.popup;
    try{
      proto.popup=function(){this.getMenuItemById('base-config').click()};
      tool('baseOptions');
    }finally{proto.popup=popup}
  }
  const original=native;
  function stable(){
    assert.deepEqual(toolbar.getBounds(),before);
    assert.equal(native,original);
    assert.equal(native.exitCode,null);
    assert.equal(stats.epoch,epoch);
  }
  openBase();
  const basemap=await ready('basemap','#base36[open]');
  stable();
  await click(basemap,'#base36 footer button');
  await wait(()=>!page('basemap'),'basemap cancel');
  openBase();
  const apply=await ready('basemap','#base36-apply');
  await js(apply,"const el=document.querySelector('#base36-source');el.value='earth';el.dispatchEvent(new Event('change',{bubbles:true}))");
  await click(apply,'#base36-apply');
  await wait(()=>!page('basemap')&&stats.project.baseMap?.source==='earth'&&stats.project.background,'basemap apply');
  stable();
  tool('layers');
  const layers=await ready('layers','#map-panel');
  stable();
  await click(layers,'.map-head button');
  await wait(()=>!page('layers'),'layers close');
  require('electron').Menu.getApplicationMenu().getMenuItemById('spatial-open').click();
  const spatial=await ready('spatial','.sp-dialog[open]');
  stable();
  spatial.close();
  await js(toolbar,"window.geo.connect('information')");
  const info=await ready('information','#project-information dd');
  stable();
  info.close();
  assert.equal(await js(toolbar,"!!document.querySelector('dialog[open],:popover-open')"),false);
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
  await js(toolbar,"window.dispatchEvent(new CustomEvent('geoda-map-options',{detail:'saveImage'}))");
  const image=await ready('image','#map-image-close');
  stable();
  await click(image,'#map-image-close');
  // Intercept all tile requests. Even fallback status belongs to the map.
  toolbar.webContents.session.webRequest.onBeforeRequest({urls:['https://tiles.openfreemap.org/*']},(_,done)=>done({cancel:true}));
  openBase();
  const dark=await ready('basemap','[data-tile-style=dark]');
  await click(dark,'[data-tile-style=dark]');
  await click(dark,'#base36-apply');
  await wait(()=>js(toolbar,"!!document.querySelector('[data-online-map=fallback]')"),'offline fallback');
  assert.equal(await js(toolbar,"document.querySelector('[data-online-map]').getClientRects().length"),0);
  assert.equal(await js(toolbar,"/OpenFreeMap|Natural Earth|Retry/.test(document.body.innerText)"),false);
  stable();
  tool('legendClick');
  await wait(()=>stats.selected===stats.theme.legend[1].count,'class selection');
  console.log('PASS',before,'CSV cancel, sample',stats.rows,'legend',stats.theme.legend[1].color,'selected',stats.selected);
  toolbar.close();
}
run().catch(e=>{console.error(e);app.exit(1)});
