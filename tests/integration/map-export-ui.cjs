// Vol I §§4.4, 4.5: verify five natural breaks on the Ceará housing
// field, edit the last color and navigate without disturbing linked keys.
async function driveMapExport(step,arg){
  const q=s=>document.querySelector(s);
  const legend=()=>q('.gda-legend[data-map-field="housing"]');
  const items=()=>Array.from(legend()?.querySelectorAll('[data-legend-item]')||[]);
  const tick=()=>new Promise(r=>setTimeout(r,20));
  async function wait(test){
    for(let i=0;i<750;i++){
      const error=q('[role=alert]')?.innerText;
      if(error)throw Error(error);
      if(test())return;
      await tick();
    }
    throw Error(step+' '+test+' '+q('.map-tools')?.outerHTML.slice(0,180));
  }
  async function set(sel,value){
    await wait(()=>q(sel)&&!q(sel).disabled);
    const el=q(sel);
    Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el),'value').set.call(el,value);
    el.dispatchEvent(new Event(el.tagName==='SELECT'?'change':'input',{bubbles:true}));
    await tick();
  }
  const press=async sel=>{
    await wait(()=>q(sel+':enabled'));
    q(sel).click();
  };
  if(step==='legend'){
    await wait(()=>q('#layer-active')?.title.includes('184 observations'));
    if(!window.geo){
      await press('#layer-settings');
      await press('#layer-styles');
      await wait(()=>q('#map-panel:popover-open'));
    }
    if(q('#theme-field').value!=='housing')await set('#theme-field','housing');
    await wait(()=>q('#theme-field').value==='housing');
    await wait(()=>legend());
    await set('#theme-method','geojenks');
    await wait(()=>legend()?.dataset.method==='geojenks');
    if(legend().dataset.k!=='5')await set('#theme-k','5');
    await wait(()=>items().length===5);
    if(!window.geo)await press('.map-head button');
    const counts=items().map(el=>+el.dataset.count);
    if(counts.join()!=='9,36,66,67,6')throw Error('Figure 4.7 counts '+counts);
    items()[4].click();
    await wait(()=>items()[4].dataset.selected==='6');
    const breaks=legend().dataset.breaks;
    items()[4].dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,cancelable:true}));
    await wait(()=>q('#legend-options[open]'));
    await set('#legend-fill','#008455');
    await set('#legend-bg','#effbf9');
    await set('#legend-precision','3');
    await press('#legend-scientific');
    await press('#legend-outlines');
    await press('#legend-apply');
    await wait(()=>items()[4]?.dataset.color==='#008455');
    const label=items()[4].querySelector('.gda-class-label').textContent;
    if(!label.includes('e-1')||breaks!==legend().dataset.breaks||items()[4].dataset.selected!=='6')
      throw Error('Legend changed membership or breaks '+label);
    const icons=q('.map-tools').querySelectorAll('img');
    await wait(()=>icons.length===10&&Array.from(icons).every(i=>i.naturalWidth>0));
    return {counts,breaks:JSON.parse(breaks),label,icons:icons.length};
  }
  if(step==='tool'){
    await press('#layer-'+arg);
    if(arg!=='fit')await wait(()=>q('.map-tools').dataset.tool===arg);
    return;
  }
  if(step==='pointer'){
    const el=q('.plot.map');
    el.scrollIntoView({block:'center'});
    await tick();
    const r=el.getBoundingClientRect();
    const [fw,fh]=el.fit??[r.width,r.height];
    const [x,y,z]=JSON.parse(q('.map-tools').dataset.camera);
    for(const [type,[a,b]] of [['pointerdown',arg[0]],['pointermove',arg[1]],['pointerup',arg[1]]]){
      el.dispatchEvent(new PointerEvent(type,{bubbles:true,pointerId:33,button:0,
        clientX:r.left+r.width/2+fw*(a-x)*z,clientY:r.top+r.height/2+fh*(b-y)*z}));
    }
    return;
  }
  if(step==='image'){
    if(window.geo){
      items()[4].dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,cancelable:true}));
      await press('#legend-export');
    }else{
      q('.plot.map').dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,cancelable:true}));
      await wait(()=>q('#brush-menu'));
      const save=Array.from(q('#brush-menu').querySelectorAll('button')).find(el=>el.innerText.includes('Save Image As'));
      if(!save)throw Error('Missing map popup command');
      save.click();
    }
    return;
  }
  if(step==='configure'){
    await wait(()=>q('#map-image-art')?.naturalWidth>0);
    if(q('#map-image-dpi').value!=='300')throw Error('Initial DPI');
    await set('#map-image-width','900');
    await set('#map-image-height','600');
    await set('#map-image-scale','.8');
    await set('#map-image-opacity','.75');
    await press('#map-image-position');
    await wait(()=>q('#map-image-art')?.naturalWidth===900);
    const box=q('#map-image-legend');
    if(parseFloat(box.style.left)<=50||parseFloat(box.style.top)<=50||box.style.opacity!=='0.75')
      throw Error('Legend placement '+box.style.cssText);
    return;
  }
  if(step==='save'){
    await set('#map-image-format',arg);
    const create=URL.createObjectURL, click=HTMLAnchorElement.prototype.click, blobs=new Map();
    let file;
    try{
      if(!window.geo?.saveImage){
        URL.createObjectURL=blob=>{
          const url=create.call(URL,blob);blobs.set(url,blob);return url;
        };
        HTMLAnchorElement.prototype.click=function(){
          if(this.download!=='Ceara.'+arg)throw Error('Wrong file '+this.download);
          file=blobs.get(this.href);
        };
      }
      await press('#map-image-save');
      await wait(()=>q('#map-image-result').textContent.includes('Ceara.'+arg));
      if(file){
        if(arg!=='svg'){
          const bitmap=await createImageBitmap(file);
          if(bitmap.width!==900||bitmap.height!==600)throw Error('Wrong dimensions');
          bitmap.close();
        }
        return new Uint8Array(await file.arrayBuffer());
      }
    }finally{
      URL.createObjectURL=create;
      HTMLAnchorElement.prototype.click=click;
    }
    return;
  }
  if(step==='close'){
    q('#map-image-close').click();
    return;
  }
  if(step==='camera'){
    const read=()=>JSON.parse(q('.map-tools').dataset.camera);
    await wait(()=>read().every((v,i)=>Math.abs(v-arg[i])<.00001));
    if(items()[4].dataset.selected!=='6')throw Error('Selection lost after navigation');
    return read().map(v=>+v.toFixed(4));
  }
  throw Error('Map action '+step);
}

async function visitLegendExport(h){
  await h.load('Ceara',184);
  await h.toolbar(require('./scenarios/thematic-maps.cjs').selectMapAxes);
  const ui=(...args)=>h.toolbar(driveMapExport,...args);
  const legend=await ui('legend');
  const keys=await h.selected(6);
  await h.capture('mapLegend','toolbar');
  // At 1x the map must still track the pointer without breaking linked keys.
  await ui('tool','pan');
  const drag=[[.5,.5],[.625,.375]];
  if(h.mapGesture)await h.mapGesture(...drag);
  else await ui('pointer',drag);
  await ui('camera',[.375,.625,1]);
  await ui('tool','fit');
  await ui('camera',[.5,.5,1]);
  const cameras=[];
  for(const [tool,from,to,want] of [
      ['zoomIn',[.25,.25],[.75,.75],[.5,.5,2]],
      ['pan',[.5,.5],[.375,.625],[.625,.375,2]],
      ['zoomOut',[.5,.5],[.5,.5],[.625,.375,1]],
      ['zoomIn',[.75,.75],[.75,.75],[.625,.375,1]],
      ['fit',null,null,[.5,.5,1]]]){
    await ui('tool',tool);
    if(from){
      if(h.mapGesture)await h.mapGesture(from,to);
      else await ui('pointer',[from,to]);
    }
    cameras.push(await ui('camera',want));
    const linked=await h.selected(6);
    if(linked.join()!==keys.join())throw Error(tool+' lost linked IDs '+linked);
  }
  await ui('tool','select');
  await ui('image');
  await h.image(driveMapExport,'configure');
  await h.capture('imageExport','image');
  const images=[];
  for(const format of ['png','bmp','svg']){
    const save=()=>h.image(driveMapExport,'save',format);
    const bytes=h.mapDownload?await h.mapDownload(format,save):await save();
    const d=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
    const ppm=Math.round(300/.0254);
    if(format==='png'&&!(d.getUint32(0)===0x89504e47&&d.getUint32(16)===900&&d.getUint32(20)===600&&
        d.getUint32(37)===0x70485973&&d.getUint32(41)===ppm&&d.getUint32(45)===ppm))
      throw Error('PNG density or size');
    if(format==='bmp'&&!(d.getUint16(0)===0x424d&&d.getUint32(18,true)===900&&d.getUint32(22,true)===600&&
        d.getUint32(38,true)===ppm&&d.getUint32(42,true)===ppm&&bytes.length===1620054))
      throw Error('BMP density or size');
    if(format==='svg'){
      const text=new TextDecoder().decode(bytes);
      if(!text.includes('data-dpi="300"')||!text.includes('housing')||!text.includes('opacity="0.75"')||
         !text.includes('#008455')||(text.match(/<path /g)||[]).length<184||text.includes('<image'))
        throw Error('Missing vector geometry or legend');
    }
    images.push({format,width:900,height:600,dpi:300});
  }
  await h.image(driveMapExport,'close');
  if((await h.selected(6)).join()!==keys.join())throw Error('Export changed selection');
  return {passed:true,legend,keys,cameras,images};
}
module.exports={visitLegendExport,driveMapExport};
