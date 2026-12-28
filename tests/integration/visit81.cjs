async function drive81(step) {
  const q=s=>document.querySelector(s);
  const tick=()=>new Promise(r=>setTimeout(r,25));
  async function wait(test) {
    for(let i=0;i<400;i++){
      if(test())return;
      await tick();
    }
    throw Error(step+' '+test+' '+q('.gda-layers')?.innerText.slice(-460));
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
    const options=await menu(1);
    if(!q('#layer-menu-zoom').disabled||!q('#layer-menu-clear').disabled)throw Error('Empty linked selection');
    return {options,layers};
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
  if(step==='apply'){
    await click('#overlay-apply');
    await wait(()=>!q('#layer-settings-dialog')&&q('#layer-active [value="1"]')?.dataset.radius==='7');
    await menu(1,true);
    const style={radius:+q('#overlay-radius').value,fill:q('#overlay-fill').value,outline:q('#overlay-outline').value,
      visible:q('#overlay-visible').checked,opacity:+q('#overlay-opacity').value};
    await click('#layer-menu-associate');
    await wait(()=>document.activeElement?.id==='associate-field');
    await set('#associate-field','Commu_Area');
    await set('#associate-source','area_num_1');
    await click('#associate-lines');
    await set('#associate-color','#335577');
    await click('#associate-set');
    await wait(()=>q('#layer-settings')?.textContent.includes('297 linked'));
    return style;
  }
  if(step==='zoom'){
    const cams={};
    const camera=()=>JSON.parse(q('.map-tools').dataset.camera);
    for(const [name,i,action] of [['areas',0,'zoom'],['points',1,'full'],['full',0,'full'],['related',1,'zoom']]){
      await menu(i,true);
      const before=camera();
      await click('#layer-menu-'+action);
      await wait(()=>!q('#layer-settings-dialog')&&camera()[2]!==before[2]);
      cams[name]=camera();
    }
    await click('#layer-settings');
    await wait(()=>q('#associate-summary'));
    return {cams,summary:q('#associate-summary').textContent};
  }
  if(step==='transfer'){
    await click('#associate-select');
    await wait(()=>q('#layer-active')?.value==='1'&&q('#layer-active')?.title.includes('1,412'));
    return;
  }
  if(step==='restore'){
    const options=await menu(0);
    await click('#layer-menu-boundary');
    await wait(()=>q('#overlay-boundary')?.checked);
    if(!q('#overlay-visible').checked||!q('#overlay-fill').disabled)throw Error('Boundary controls');
    await click('#overlay-apply');
    await wait(()=>!q('#layer-settings-dialog')&&q('#layer-active [value="0"]')?.dataset.boundary==='true');
    await menu(0);
    if(!q('#overlay-boundary').checked)throw Error('Boundary was not saved');
    await click('#layer-menu-activate');
    await wait(()=>q('#layer-active')?.value==='0');
    return options;
  }
  throw Error(step);
}

async function visit81(h) {
  await h.load('Layers81',77,'gdan');
  const ids=await h.selected(14);
  const menu=await h.toolbar(drive81,'menu');
  await h.capture('mapmenu','toolbar');
  await h.toolbar(drive81,'style');
  await h.capture('pointradius','toolbar');
  const style=await h.toolbar(drive81,'apply');
  const zoom=await h.toolbar(drive81,'zoom');
  const retained=await h.selected(14);
  await h.toolbar(drive81,'transfer');
  const linked=await h.selected(297);
  const options=await h.toolbar(drive81,'restore');
  const restored=await h.selected(14);
  return {passed:true,ids,menu,style,...zoom,retained,linked,options,restored};
}
module.exports={visit81};
