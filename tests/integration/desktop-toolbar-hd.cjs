// Run inside the isolated Electron profile. Check the empty frame and
// the loaded frame separately, including the rightmost button hit target.
async function desktopToolbar({toolbar,call,drive}){
  const {BrowserWindow}=require('electron');
  const path=require('node:path'),fs=require('node:fs'),assert=require('node:assert/strict');
  const out=path.dirname(process.argv[2]);
  const wait=async f=>{
    for(let i=0;i<320;i++){if(await f())return;await new Promise(r=>setTimeout(r,20))}
    throw Error(String(f));
  };
  await wait(()=>toolbar(()=>!!document.querySelector('[data-tool=OPEN]:enabled')));
  const win=BrowserWindow.getAllWindows().find(w=>w.webContents.getURL().endsWith('/index.html'));
  const {width,height}=win.getBounds();
  if(process.platform==='darwin')assert.equal(height,80);
  const initial=await toolbar(()=>document.querySelectorAll('nav[data-classic] > button:enabled').length);
  assert.equal(initial,1);
  await require('./scenarios/classic-menus.cjs').sample(toolbar,call,'Oaxaca');
  await wait(()=>toolbar(()=>document.querySelector('[data-tool=box]')?.disabled===false));
  const loaded=await toolbar(()=>({
    titles:Array.from(document.querySelectorAll('nav[data-classic] > button'),b=>b.title),
    menus:document.querySelectorAll('[data-tool][aria-haspopup]').length,
    icons:document.querySelectorAll('nav [data-classic-hd]').length,
    title:document.title
  }));
  assert.equal(loaded.icons,25);
  assert.equal(loaded.menus,7);
  assert.deepEqual(loaded.titles,require('../reference/toolbar31-legacy.json').tools.map(x=>x.title));
  assert.match(loaded.title,/Oaxaca/i);
  const result={width,height,...loaded,sizes:[]};
  const [,h]=win.getContentSize();
  win.setResizable(true);
  for(const w of [width,1024,800]){
    win.setContentSize(w,h);
    await wait(()=>toolbar(()=>document.querySelector('[data-tool=regression]')?.clientWidth>0));
    const metrics=await toolbar(()=>{
      const tools=Array.from(document.querySelectorAll('nav[data-classic]>button'));
      const rows=new Set();
      for(const b of tools){
        const r=b.getBoundingClientRect();
        rows.add(r.top);
        if(r.width<28||r.left<0||r.right>innerWidth||r.top<0||r.bottom>innerHeight||
          !b.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)))throw Error('Clipped '+b.id);
      }
      return [innerWidth,rows.size,tools[0].querySelector('svg').getBoundingClientRect().width];
    });
    assert.equal(await toolbar(require('./toolbar-style.cjs').inspectMapOutline),metrics[2]);
    assert.equal(metrics[0],w);
    assert.equal(metrics[1],1);
    result.sizes.push(metrics);
    if(w===width)fs.writeFileSync(path.join(out,'toolbar.png'),(await win.webContents.capturePage()).toPNG());
  }
  win.setContentSize(width,h);
  win.setResizable(false);
  await toolbar(()=>document.querySelector('[data-tool=box]').click());
  await drive('study',async()=>{
    const q=()=>document.querySelector('.d19-modal[open] button[type=button]');
    for(let i=0;i<150&&!q();i++)await new Promise(r=>setTimeout(r,20));
    q().click();
  },'box161');
  await wait(async()=>!(await call('geoda_workspace_state',{})).windows.some(w=>w.kind==='box'));
  return result;
}
module.exports={desktopToolbar};
