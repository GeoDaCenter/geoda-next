async function control(step,online){
  const q=s=>document.querySelector(s);
  const delay=ms=>new Promise(r=>setTimeout(r,ms));
  async function wait(test){
    for(let i=0;i<500;i++){
      if(test())return;
      await delay(50);
    }
    throw Error(step+' '+String(test)+' '+document.body.innerText.slice(0,250));
  }
  const set=async(el,value)=>{
    Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el),'value').set.call(el,value);
    el.dispatchEvent(new Event(el.tagName==='SELECT'?'change':'input',{bubbles:true}));
    await delay(50);
  };
  const options=detail=>window.dispatchEvent(new CustomEvent('geoda-map-options',{detail}));
  const colors=()=>Array.from(document.querySelectorAll('.gda-legend [data-legend-item]'),el=>el.dataset.color);
  if(step==='offline'){
    if(Object.hasOwn(navigator,'onLine'))throw Error('Unexpected network override');
    Object.defineProperty(navigator,'onLine',{value:false,configurable:true});
    return true;
  }
  if(step==='restore')return delete navigator.onLine;
  if(step==='fallback'){
    await wait(()=>q('[data-online-map="fallback"]'));
    if(!q('[data-online-map]').textContent.includes('Natural Earth'))throw Error('Missing offline fallback');
    return true;
  }
  if(step==='picker'){
    await wait(()=>q('#layer-settings')&&colors().length>1);
    if(q('#layer-palette,.map-open'))throw Error('Duplicate map controls');
    if(!window.geo&&!q('.panel .map-tools'))throw Error('Missing map toolbar');
    if(!window.geo){
      q('#layer-settings').click();
      await wait(()=>q('#layer-styles'));
      q('#layer-styles').click();
      await wait(()=>q('#map-panel:popover-open'));
      if(q('#theme-field').getBoundingClientRect().width<25)throw Error('Map field is clipped');
      q('.map-head button').click();
      await delay(250);
    }
    q('.gda-legend [data-legend-item]').dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,cancelable:true}));
    await wait(()=>q('#legend-options[open]'));
    q('#legend-palette').click();
    await wait(()=>q('#palette-menu:popover-open')&&q('#palette-filter')===document.activeElement);
    if(document.querySelectorAll('#palette-list [role=option]').length!==24)throw Error('Missing palettes');
    return true;
  }
  if(step==='palette'){
    const key=k=>q('#palette-filter').dispatchEvent(new KeyboardEvent('keydown',{key:k,bubbles:true,cancelable:true}));
    await set(q('#palette-filter'),'categorical');
    key('ArrowDown');
    await wait(()=>q('#palette-list [data-active=true]')?.dataset.ramp==='harbor');
    await set(q('#palette-filter'),'Harb');
    if(q('#palette-list [data-active=true]')?.dataset.ramp!=='harbor')throw Error('Palette search');
    key('Enter');
    await wait(()=>q('#legend-palette').dataset.preset==='harbor'&&!q('#palette-menu:popover-open'));
    q('#legend-palette').click();
    await wait(()=>q('#palette-menu:popover-open')&&q('[data-ramp=harbor]')?.ariaSelected==='true');
    key('Escape');
    await wait(()=>!q('#palette-menu:popover-open')&&q('#legend-options[open]'));
    q('#legend-palette').click();
    await wait(()=>q('#palette-menu:popover-open')&&q('[data-ramp=lagoon]'));
    q('[data-ramp=lagoon]').click();
    await delay(50);
    q('#legend-reverse').click();
    await delay(50);
    if(!q('#legend-palette').textContent.includes('Lagoon · reversed'))throw Error('Reversed name');
    await set(q('[data-swatch="1"]'),'#327aa2');
    if(q('#legend-palette').dataset.preset!=='custom')throw Error('Edited palette');
    const expected=Array.from(document.querySelectorAll('[data-swatch]'),el=>el.value);
    if(expected[1]!=='#327aa2'||expected[0]!=='#133257')throw Error('Unexpected ramp '+expected);
    return expected;
  }
  if(step==='save'){
    q('#legend-apply').click();
    await wait(()=>colors()[1]==='#327aa2');
    return colors();
  }
  if(online!=='result'){
    q('#layer-base-options').click();
    q('#base-config').click();
    await wait(()=>q('#base36[open]'));
    if(online){
      q('[data-tile-style="'+step+'"]').click();
      await delay(60);
    }else await set(q('#base36-source'),step);
    if(q('#base36-source').value!==step)throw Error('No '+step);
    if(!online)return Array.from(document.querySelectorAll('#base36-source optgroup:first-of-type option'),el=>el.value);
    q('#base36-apply').click();
    await wait(()=>!q('#base36[open]'));
    return true;
  }
  await wait(()=>q('[data-online-map]')?.dataset.source===step);
  await delay(350);
  await wait(()=>q('[data-online-map="ready"]')||q('[data-online-map="fallback"]'));
  await delay(700);
  const state=q('[data-online-map]').dataset.onlineMap;
  if(state!=='ready')throw Error('No vector tiles '+step+' '+state+' '+q('[data-online-map]').title);
  if(step==='dark'){
    options('saveImage');
    await wait(()=>q('#map-image-art')?.naturalWidth);
    const svg=decodeURIComponent(q('#map-image-art').src.split(',').slice(1).join(','));
    if(!svg.includes('data:image/png;base64,')||!svg.includes('OpenStreetMap contributors'))throw Error('Online export');
    q('#map-image-close').click();
    await delay(200);
  }
  return state;
}
async function visitMapAutomation(h,themes=[]){
  await h.load('Ceara',184);
  await h.openStyles?.();
  const style=h.styles||h.toolbar,frame=h.styles?'styles':'toolbar';
  await style(control,'picker');
  await h.capture('picker',frame);
  const expected=await style(control,'palette');
  await h.capture('palette',frame);
  const colors=await style(control,'save');
  if(expected.some((c,i)=>colors[i]!==c))throw Error('Palette not applied');
  const tiles={};
  for(const theme of themes){
    await style(control,theme,true);
    tiles[theme]=await h.toolbar(control,theme,'result');
  }
  // Desktop renders tiles in the toolbar process, separate from the visible dialog.
  let fallback;
  await h.toolbar(control,'offline');
  try{
    await style(control,'liberty',true);
    fallback=await h.toolbar(control,'fallback');
  }finally{await h.toolbar(control,'restore')}
  const sources=await style(control,'atlas');
  await h.capture('basemap',frame);
  return {passed:true,colors,sources,tiles,fallback};
}
module.exports={visitMapAutomation};
