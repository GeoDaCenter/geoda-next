// Invoke from the application menu in both hosts. The visual position changes
// while the original ID and selected municipal keys remain identical.
async function driveUniqueValues(step){
  const q=s=>document.querySelector(s);
  const all=s=>Array.from(document.querySelectorAll(s));
  const tick=()=>new Promise(r=>setTimeout(r,25));
  async function wait(test){
    for(let i=0;i<660;i++){
      if(q('[role=alert]')?.textContent)throw Error(q('[role=alert]').textContent);
      if(test())return;
      await tick();
    }
    throw Error('Unique '+step+' '+test);
  }
  function set(selector,value){
    const el=q(selector);el.value=value;el.dispatchEvent(new Event('change',{bubbles:true}));
  }
  function drag(a,b){
    const dataTransfer=new DataTransfer();
    if(!a.draggable)throw Error('Category not draggable');
    for(const [el,kind] of [[a,'dragstart'],[b,'dragover'],[b,'drop'],[a,'dragend']])
      el.dispatchEvent(new DragEvent(kind,{dataTransfer,bubbles:true,cancelable:true}));
  }
  if(step==='axes'){
    await wait(()=>q('#theme-x'));
    for(const [axis,value] of [['x','housing'],['y','sanitation']]){
      set('#theme-'+axis,value);
      await wait(()=>q('#theme-'+axis).value===value);
    }
    q('dialog[aria-label="Overview variables"][open] p button')?.click();
  }else if(step==='variable'){
    await wait(()=>q('#category-method'));
    set('#category-method','unique');
    await wait(()=>q('#category-apply:enabled')&&q('#category-variable option[value=zika_d]'));
    const options=all('#category-variable option');
    if(options.some(o=>!o.text.includes('Integer')))throw Error('Expected only integer choices');
    set('#category-variable','zika_d');
    await wait(()=>q('.cat-bars')?.dataset.counts==='[152,32]'&&q('#category-apply:enabled'));
    q('#category-apply').click();
    return options.length;
  }else if(step==='zika'){
    const rows=()=>all('.gda-legend[data-map-field="zika_d"] [data-legend-item]');
    const order=()=>rows().map(b=>+b.dataset.count);
    await wait(()=>order().join()==='152,32');
    const palette=rows().map(b=>b.dataset.color);
    rows()[1].click();
    await wait(()=>rows()[1].dataset.selected==='32');
    drag(rows()[1],rows()[0]);
    await wait(()=>order().join()==='32,152');
    if(rows()[0].dataset.selected!=='32'||rows()[0].querySelector('.gda-class-label').textContent!=='1'||
       rows().map(b=>b.dataset.color).join()!==palette.join())throw Error('Swapped ID or color position');
    rows()[0].dispatchEvent(new KeyboardEvent('keydown',{key:'ArrowDown',altKey:true,bubbles:true}));
    await wait(()=>order().join()==='152,32');
    if(rows()[1].dataset.selected!=='32')throw Error('Lost the selected municipalities after keyboard reorder');
    return {counts:order(),palette};
  }else if(step==='match'){
    const rows=()=>all('.stat-legend [data-bin]');
    const order=()=>rows().map(b=>+b.dataset.count);
    await wait(()=>q('[data-candidate][value="zika_d"]'));
    if(rows().length||all('[data-candidate]:checked').length)throw Error('Expected empty co-location setup');
    for(const name of ['zika_d','mic_d']){
      const input=q('[data-candidate][value="'+name+'"]');
      input.click();
      await wait(()=>input.checked);
    }
    const candidates=all('[data-candidate]').map(el=>el.value);
    await wait(()=>q('[data-co-ok]:enabled'));
    q('[data-co-ok]').click();
    await wait(()=>order().join()==='52,115,17');
    const palette=all('.stat-legend input[type=color]').map(el=>el.value);
    drag(rows()[2].parentElement,rows()[0].parentElement);
    await wait(()=>order().join()==='17,115,52');
    if(rows()[0].title!=='1'||all('.stat-legend input[type=color]').map(el=>el.value).join()!==palette.join())
      throw Error('Co-location color order changed');
    rows()[0].click();
    await wait(()=>rows()[0].dataset.active==='17'&&all('.stat-panel svg [data-selected=true]').length===17);
    return {counts:order(),palette,candidates};
  }else throw Error('Unknown step '+step);
}
async function visitUniqueValues(h){
  await h.load('Ceara',184);
  if(h.overview)await h.overview(driveUniqueValues,['housing','sanitation'],'axes');
  else await h.toolbar(driveUniqueValues,'axes');
  await h.currentMapType();
  const fields=await h.study(driveUniqueValues,'variable');
  await h.openStyles?.();
  const zika=await (h.styles||h.toolbar)(driveUniqueValues,'zika');
  const positive=await h.selected(32);
  await h.open('colocation','Map');
  const {candidates,...match}=await h.study(driveUniqueValues,'match');
  const common=await h.selected(17);
  if(common.some(id=>!positive.includes(id))||!common.includes('2300606')||common.includes('2300200'))
    throw Error('Zika and Microcephaly overlap is not a subset of Zika');
  await h.capture('category-swap');
  await h.close();
  return {passed:true,fields,candidates,zika,positive,match,common};
}
module.exports={visitUniqueValues,driveUniqueValues};
