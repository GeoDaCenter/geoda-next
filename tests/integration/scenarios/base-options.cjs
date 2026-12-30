async function baseOptions({call,toolbar,menu,drive,capture,save,reopen}){
  const epoch=await require('./classic-menus.cjs').sample(toolbar,call,'Carjackings');
  const wait=async(f,label)=>{
    for(let i=0;i<400;i++){const val=await f();if(val)return val;await new Promise(r=>setTimeout(r,25))}
    throw Error(label||String(f));
  };
  const map=()=>call('geoda_map_state',{});
  const state=()=>call('geoda_workspace_state',{});
  const open=mode=>call('geoda_basemap_settings',{epoch,mode});
  const check=async (percent)=>{
    const m=await map();
    if(m.basemap.transparency!==percent||m.basemap.source!=='atlas'||Math.abs(m.mapOpacity-(100-percent)/100)>1e-5||
      m.camera.join()!=='0.375,0.625,2')throw Error(JSON.stringify(m));
    return m.mapOpacity;
  };
  const run=fn=>drive('basemap',fn,'baseOptions246');
  await call('geoda_map_view',{camera:[.375,.625,2]});
  const {revision}=await state();
  await check(0);
  if(menu){
    await toolbar(()=>{localStorage.setItem('geoda-next.language','zh');window.dispatchEvent(new Event('geoda-next.language'))});
    const {baseMenu}=require('../../../apps/shared/baseMenu.ts');
    const items=baseMenu({coverage:false},()=>{});
    if(items[1].enabled||items[4].submenu[2].enabled||!items[3].checked||items[5].submenu.length!==4)throw Error('Menu');
    await open('config');
  }else await toolbar(async()=>{
    const q=s=>document.querySelector(s);
    q('#layer-base-options').click();
    if(!q('#base-choices:popover-open')||!q('#base-transparency:enabled')||!q('#base-atlas[aria-pressed=true]')||!q('#base-maplibre:disabled'))throw Error('Base menu');
    q('#base-config').click();
  });
  const ui=await run(async()=>{
    const q=s=>document.querySelector(s);
    const title=q('#base36-title').textContent;
    if(q('#base36-slider').value!=='100'||!q('#base36-slider:enabled')||q('#base36-source').value!=='atlas'||q('#base36-value').textContent!=='0.00')throw Error('Default');
    q('[data-tile-style=dark]').click();
    await new Promise(r=>requestAnimationFrame(r));
    if(q('#base36-source').value!=='dark')throw Error('Picker');
    q('#base36-reset').click();
    await new Promise(r=>requestAnimationFrame(r));
    const source=q('#base36-source');
    if(source.value!=='atlas'||q('#base36-value').textContent!=='0.00')throw Error('Reset');
    return title;
  });
  if(ui!==(menu?'底图配置':'Basemap Configuration'))throw Error('Labels '+ui);
  if(menu)await capture('basemap','#base36[open]');
  await run(()=>{document.querySelector('#base36-apply').click();return true});
  await wait(async()=> (await map()).basemap.source==='atlas');
  const opacity=[await check(0)];
  if(menu)await open('transparency');
  else await toolbar(()=>{document.querySelector('#layer-base-options').click();document.querySelector('#base-transparency').click()});
  const live=await run(async()=>{
    const q=s=>document.querySelector(s), el=q('#base36-slider');
    if(q('#base36-source')||el.value!=='100')throw Error('Unexpected dialog');
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(el,'60');
    el.dispatchEvent(new Event('input',{bubbles:true}));
    await new Promise(r=>requestAnimationFrame(r));
    if(q('#base36-value').textContent!=='0.40')throw Error('Reversed direction');
    return q('#base36-title').textContent;
  });
  await wait(async()=> (await map()).basemap.transparency===40);
  opacity.push(await check(40));
  await run(()=>{document.querySelector('#base36-apply').click();return true});
  await call('geoda_map_transparency',{percent:19});
  opacity.push(await check(19));
  await call('geoda_map_transparency',{percent:40});
  await call('geoda_map_refresh',{});
  opacity.push(await check(40));
  if((await state()).revision!==revision)throw Error('Selection changed');
  await open('config');
  await run(()=>{document.querySelector('[data-tile-style=dark]').click();document.querySelector('#base36 footer button').click();return true});
  await check(40);
  await save(wait);
  await toolbar(()=>{document.querySelector('[data-tool=CLOSE]').click();document.querySelector('.close-workspace [value=close]').click()});
  await wait(()=>toolbar(()=>!!document.querySelector('[data-tool=OPEN]:enabled')));
  await reopen();
  await wait(()=>toolbar(()=>!!document.querySelector('[data-tool=TABLE]:enabled')));

  opacity.push(await check(40));
  await call('geoda_map_basemap',{source:'none'});
  if((await map()).mapOpacity!==1)throw Error('Hidden');
  let rejected=false;
  try{await call('geoda_basemap_settings',{epoch:(await state()).epoch,mode:'transparency'})}catch{rejected=true}
  if(!rejected)throw Error('Transparency available without base');
  return {ui,live,opacity};
}
module.exports={baseOptions};
