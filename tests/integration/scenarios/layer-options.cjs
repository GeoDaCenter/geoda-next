async function driveLayerOptions(step,arg) {
  const q=s=>document.querySelector(s);
  const tick=()=>new Promise(r=>setTimeout(r,25));
  async function wait(test) {
    for(let i=0;i<400;i++){
      if(test())return;
      await tick();
    }
    throw Error(step+' '+test+' '+document.activeElement?.id);
  }
  async function click(s){
    await wait(()=>q(s)?.matches(':enabled,summary'));
    q(s).click();
    await tick();
  }
  async function set(s,value){
    await wait(()=>q(s)?.matches(':enabled'));
    const el=q(s);
    Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el),'value').set.call(el,value);
    el.dispatchEvent(new Event(el.tagName==='INPUT'?'input':'change',{bubbles:true}));
    await tick();
    if(q(s)?.value!==value)throw Error('Failed setting '+s+' to '+value);
  }
  async function menu(i,key=false) {
    if(!q('#layer-settings-dialog'))await click('#layer-settings');
    const sel='.layer-stack [data-layer="'+i+'"]';
    await wait(()=>q(sel));
    const target=q(sel),box=target.getBoundingClientRect();
    target.dispatchEvent(key?new KeyboardEvent('keydown',{key:'F10',shiftKey:true,bubbles:true,cancelable:true}):
      new MouseEvent('contextmenu',{bubbles:true,cancelable:true,clientX:box.x+20,clientY:box.y+12}));
    await wait(()=>q('.layer-menu')?.ariaLabel===q(sel).dataset.name);
    return Array.from(document.querySelectorAll('.layer-menu button'),el=>el.innerText);
  }
  if(step==='menu'){
    await wait(()=>q('#layer-active')?.value==='0');
    const layers=Array.from(q('#layer-active').options,o=>o.textContent);
    return layers;
  }
  if(step==='options'){
    const options=await menu(1);
    if(!q('#layer-menu-zoom').disabled||!q('#layer-menu-clear').disabled)throw Error('Empty linked selection');
    return options;
  }
  if(step==='style'){
    await click('#layer-menu-radius');
    await wait(()=>q('#point-radius[open]'));
    await click('#radius-close');
    await click('#layer-settings-dialog details summary');
    await wait(()=>!q('#point-radius'));
    for(const value of ['0','33','2.5']){
      await set('#overlay-radius',value);
      if(!q('#overlay-apply').disabled)throw Error('Invalid point radius '+value);
    }
    await set('#overlay-radius','7');
    await set('#overlay-fill','#e6780f');
    await set('#overlay-opacity','0.55');
    await click('#overlay-visible');
    await set('#overlay-outline','#264658');
    return;
  }
  if(step==='applied'){
    await wait(()=>!q('#layer-settings-dialog')&&q('#layer-active [value="1"]')?.dataset.radius==='7');
    return;
  }
  if(step==='associate'){
    await menu(1,true);
    const style={radius:+q('#overlay-radius').value,fill:q('#overlay-fill').value,outline:q('#overlay-outline').value,
      visible:q('#overlay-visible').checked,opacity:+q('#overlay-opacity').value};
    await click('#layer-menu-associate');
    await wait(()=>document.activeElement?.id==='associate-field');
    await set('#associate-field','Commu_Area');
    await set('#associate-source','area_num_1');
    await click('#associate-lines');
    await set('#associate-color','#335577');
    return style;
  }
  if(step==='linked'){
    await wait(()=>q('#layer-settings')?.textContent.includes('297 linked'));
    return;
  }
  if(step==='camera'){
    const camera=()=>JSON.parse(q('.map-tools').dataset.camera);
    await wait(()=>!q('#layer-settings-dialog')&&camera()[2]!==arg);
    return camera();
  }
  if(step==='zoom'){
    await menu(arg[0],true);
    await wait(()=>q('#layer-menu-'+arg[1]+':enabled'));
    return;
  }
  if(step==='summary'){
    await wait(()=>q('#associate-summary'));
    return q('#associate-summary').textContent;
  }
  if(step==='transferred'){
    await wait(()=>q('#layer-active')?.value==='1'&&q('#layer-active')?.title.includes('1,412'));
    return;
  }
  if(step==='restore'){
    const options=await menu(0);
    await click('#layer-menu-boundary');
    await wait(()=>q('#overlay-boundary')?.checked);
    if(!q('#overlay-visible').checked||!q('#overlay-fill').disabled)throw Error('Boundary controls');
    return options;
  }
  if(step==='boundary'){
    await wait(()=>!q('#layer-settings-dialog')&&q('#layer-active [value="0"]')?.dataset.boundary==='true');
    return;
  }
  if(step==='activate'){
    await menu(0);
    if(!q('#overlay-boundary').checked)throw Error('Boundary was not saved');
    await wait(()=>q('#layer-menu-activate:enabled'));
    return;
  }
  throw Error(step);
}

async function visitLayerOptions(h) {
  await h.load('Layers81',77,'gdan');
  const ids=await h.selected(14);
  const bar=(...args)=>h.toolbar(driveLayerOptions,...args);
  const panel=async(step,arg,open=true)=>{
    if(open&&h.openLayerSettings)await h.openLayerSettings();
    if(open&&!h.openLayerSettings)await h.toolbar(()=>document.querySelector('#layer-settings').click());
    return (h.layerSettings||h.toolbar)(driveLayerOptions,step,arg);
  };
  const submit=selector=>h.closeLayerSettings?h.closeLayerSettings(selector):
    h.toolbar(id=>document.querySelector(id).click(),selector);
  const target=h.layerSettings?'layerSettings':'toolbar';
  const menu={layers:await bar('menu'),options:await panel('options')};
  await h.capture('mapmenu',target);
  await panel('style',null,false);
  await h.capture('pointradius',target);
  await submit('#overlay-apply');
  await bar('applied');
  const style=await panel('associate');
  await submit('#associate-set');
  await bar('linked');
  const cams={};
  for(const [name,i,action] of [['areas',0,'zoom'],['points',1,'full'],['full',0,'full'],['related',1,'zoom']]){
    const before=await bar('camera');
    await panel('zoom',[i,action]);
    await submit('#layer-menu-'+action);
    cams[name]=await bar('camera',before[2]);
  }
  const zoom={cams,summary:await panel('summary')};
  const retained=await h.selected(14);
  await submit('#associate-select');
  await bar('transferred');
  const linked=await h.selected(297);
  const options=await panel('restore');
  await submit('#overlay-apply');
  await bar('boundary');
  await panel('activate');
  await submit('#layer-menu-activate');
  await bar('menu');
  const restored=await h.selected(14);
  return {passed:true,ids,menu,style,...zoom,retained,linked,options,restored};
}
module.exports={visitLayerOptions};
