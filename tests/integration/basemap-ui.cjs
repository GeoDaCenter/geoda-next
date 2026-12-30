// Vol I §§4.5.3, 4.5.3.1. The same housing map and two transparency
// levels as figs. 4.12–13, using the offline Natural Earth source.
async function driveBasemap(step){
  const q=s=>document.querySelector(s);
  const legend=()=>q('.gda-legend[data-map-field="housing"]');
  const entries=()=>Array.from(legend()?.querySelectorAll('[data-legend-item]')||[]);
  const tick=()=>new Promise(r=>setTimeout(r,25));
  async function wait(test){
    for(let i=0;i<710;i++){
      if(q('[role=alert]')?.innerText)throw Error(q('[role=alert]').innerText);
      if(test())return;
      await tick();
    }
    throw Error('Base Map '+step+' '+test+' '+q('.map-tools')?.outerHTML.slice(0,160));
  }
  async function set(sel,value){
    await wait(()=>q(sel)&&!q(sel).disabled);
    const el=q(sel);
    Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el),'value').set.call(el,value);
    el.dispatchEvent(new Event(el.tagName==='SELECT'?'change':'input',{bubbles:true}));
    await tick();
  }
  const click=async sel=>{await wait(()=>q(sel+':enabled'));q(sel).click()};
  const opacity=()=>+Number(q('.map-tools').dataset.opacity).toFixed(2);
  if(step==='housing'){
    await wait(()=>q('#layer-active')?.title.includes('184 observations'));
    for(const [id,field] of [['field','housing']]){
      if(q('#theme-'+id).value!==field)await set('#theme-'+id,field);
      await wait(()=>q('#theme-'+id).value===field);
    }
    await wait(()=>legend());
    await set('#theme-method','geojenks');
    await wait(()=>legend()?.dataset.method==='geojenks');
    if(legend().dataset.k!=='5')await set('#theme-k','5');
    await wait(()=>entries().length===5);
    const counts=entries().map(el=>+el.dataset.count);
    if(counts.join()!=='9,36,66,67,6'||opacity()!==1)throw Error('Natural breaks '+counts);
    entries()[4].click();
    await wait(()=>entries()[4].dataset.selected==='6');
    return counts;
  }
  if(step==='light'||step==='mono'){
    await click('#layer-base-options');
    await click('#base-config');
    await wait(()=>q('#base36[open]'));
    if(!q('#base36-source [value=maplibre]').disabled)throw Error('Invalid coverage in Brazil');
    if(step==='light'){
      if(q('#base36-source').value!=='atlas')throw Error('Missing Roads and borders');
      await set('#base36-source','earth');
      if(q('#base36-value').textContent!=='0.00')throw Error('Wrong initial transparency');
      await set('#base36-slider','31');
    }else{
      if(q('#base36-source').value!=='earth'||q('#base36-value').textContent!=='0.69')throw Error('Lost selected transparency');
      await click('#base36-monochrome');
      await set('#base36-slider','60');
    }
    return +q('#base36-value').textContent;
  }
  if(step==='apply69'||step==='apply40'){
    const expected=step==='apply69'?.31:.60;
    await click('#base36-apply');
    await wait(()=>opacity()===expected&&q('#layer-background')?.checked&&entries()[4]?.dataset.selected==='6');
    if(q('.gda-source')?.textContent!=='Natural Earth')throw Error('Missing attribution');
    return opacity();
  }
  if(step==='preview'){
    entries()[4].dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,cancelable:true}));
    await click('#legend-export');
    return;
  }
  if(step==='checkImage'){
    await wait(()=>q('#map-image-art')?.naturalWidth>0);
    const svg=decodeURIComponent(q('#map-image-art').src.split(',').slice(1).join(','));
    if(!svg.includes('Fortaleza</text>')||!svg.includes('rgb(207,207,207)')||
      !svg.includes('rgb(248,248,248)')||!svg.includes('fill-opacity="0.6"'))
      throw Error('Missing land, water, city or transparent selected geometry');
    q('#map-image-close').click();
    return 'Fortaleza';
  }
  if(step==='hide'){
    await click('#layer-base-options');
    await click('#base-config');
    await set('#base36-source','none');
    await click('#base36-apply');
    await wait(()=>!q('#layer-background')?.checked&&opacity()===1);
    return opacity();
  }
  throw Error('Unknown base map step '+step);
}
async function visitBasemapSettings(h){
  await h.load('Ceara',184);
  const ui=step=>h.toolbar(driveBasemap,step);
  await h.toolbar(require('./scenarios/thematic-maps.cjs').selectMapAxes,'housing','sanitation');
  const counts=await ui('housing'),keys=await h.selected(6);
  if(keys.join()!=='2301703,2305605,2307601,2308906,2312502,2313104')throw Error('Housing IDs '+keys);
  const transparency=[await ui('light')],opacity=[await ui('apply69')];
  transparency.push(await ui('mono'));
  await h.capture('basemap-settings','toolbar');
  opacity.push(await ui('apply40'));
  await ui('preview');
  const city=await h.image(driveBasemap,'checkImage');
  if((await h.selected(6)).join()!==keys.join())throw Error('Linked housing IDs changed');
  opacity.push(await ui('hide'));
  if((await h.selected(6)).join()!==keys.join()||opacity.join()!=='0.31,0.6,1'||transparency.join()!=='0.69,0.4')
    throw Error('Transparency or selection not restored');
  return {passed:true,source:'Natural Earth',city,counts,keys,transparency,opacity};
}
module.exports={visitBasemapSettings};
