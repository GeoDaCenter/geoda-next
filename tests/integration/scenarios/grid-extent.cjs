async function driveGridExtent(step,payload){
  const q=s=>document.querySelector(s);
  const tick=()=>new Promise(r=>setTimeout(r,22));
  const body=()=>q('tbody[data-epoch]');
  const ready=()=>body()?.rows.length&&body().closest('table').ariaBusy==='false';
  const field=name=>q('button[data-column="'+name+'"]')?.closest('th').dataset.fieldIndex;
  const values=fields=>Array.from(body().rows,r=>[r.dataset.key,...fields.map(name=>
    Number(r.querySelector('td[data-cell-index="'+field(name)+'"]').title))]);
  function check(ok,why){if(!ok)throw Error(step+' '+why);}
  async function wait(test){
    for(let i=0;i<750;i++){
      if(test())return;
      if(q('.tool-error'))throw Error(q('.tool-error').innerText);
      await tick();
    }
    throw Error(step+' '+test+' '+q('[role=alert]')?.innerText+' '+q('#shape-dialog')?.innerText.slice(-235));
  }
  async function click(s){
    await wait(()=>q(s)?.matches(':enabled'));q(s).scrollIntoView({block:'nearest'});q(s).click();await tick();
  }
  async function set(s,value){
    await wait(()=>q(s)?.matches(':enabled'));
    const el=q(s);
    Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el),'value').set.call(el,value);
    el.dispatchEvent(new Event(el.tagName==='SELECT'?'change':'input',{bubbles:true}));await tick();
    check(q(s).value===value,s+' '+value);
  }
  async function replace(s,files){
    const dt=new DataTransfer();
    for(const f of files)dt.items.add(f);
    const el=q(s);el.files=dt.files;
    el.dispatchEvent(new Event('change',{bubbles:true}));
    await tick();await wait(()=>!q('#shape-cancel').disabled);
  }
  function settings(){
    const values=['rows','columns'].map(id=>+q('#shape-'+id).value);
    const bounds=Array.from({length:4},(_,i)=>+q('#shape-bound-'+i).value);
    const node=q('#grid77-size');
    check(node&&q('#shape-create:enabled'),'no preview');
    return {rows:values[0],columns:values[1],bounds,epsg:+q('#grid-epsg').value,dx:+node.dataset.dx,dy:+node.dataset.dy};
  }
  if(step==='inputs'){
    await wait(()=>q('#shape-dialog[open]')&&ready());
    check(q('#shape-source').value==='manual'&&q('#shape-create:disabled'),'manual grid defaults');
    await set('#shape-rows','10');await set('#shape-columns','5');
    for(const [i,n] of [-87.9,41.6,-87.5,42].entries())await set('#shape-bound-'+i,String(n));
    const manual=settings();
    await click('[name=shape-source][value=ascii]');await set('#grid-epsg','32616');
    await replace('#shape-ascii',[new File(['4 2 430000 4610000 450000 4650000'],'bounds.txt')]);
    const ascii=settings();
    check(q('#shape-rows').disabled&&q('#shape-bound-0').readOnly,'ASCII is read only');
    await click('[name=shape-source][value=file]');
    const bad=new File(['unexpected'],'bad.shp');
    await replace('#shape-ref',[bad]);
    check(q('#shape-create').disabled&&q('[role=alert]').textContent.includes('Shapefile'),'bad SHP');
    const files=[];
    for(const ext of ['shp','prj']){
      const name='Chicago77.'+ext;
      const bytes=payload?Uint8Array.from(atob(payload[ext]),c=>c.charCodeAt(0)):
        await (await fetch('/'+name)).arrayBuffer();
      files.push(new File([bytes],name));
    }
    await replace('#shape-ref',[files[0]]);
    check(q('#shape-create').disabled&&q('#grid-epsg').value==='0','unknown CRS');
    await set('#grid-epsg','4326');
    check(q('#shape-create:enabled'),'explicit CRS');
    await replace('#shape-ref',files);
    await wait(()=>q('#shape-ref-info')&&q('#shape-create:enabled'));
    check(q('#grid-epsg').disabled&&q('#shape-bound-0').readOnly,'file CRS and bounds');
    await set('#shape-rows','10');await set('#shape-columns','5');
    await set('#shape-name','Chicago grid');
    const info=q('#shape-ref-info');
    return {manual,ascii,file:settings(),features:+info.dataset.features,vertices:+info.dataset.vertices};
  }
  if(step==='create'){
    const prior=body().dataset.epoch;await click('#shape-create');
    await wait(()=>ready()&&body().dataset.epoch!==prior&&!q('#shape-dialog')&&field('ROW'));
    check(body().rows.length===50,'fifty cells');
    return values(['POLY_ID','ROW','COL']);
  }
  if(step==='count'){
    await click('#join-toggle');await wait(()=>q('#tools-ready[data-ready=true]'));
    const el=q('#join-source'),layer=Array.from(el.options).find(o=>o.textContent.includes('Carjackings'));
    check(layer,'source points');
    await set('#join-source',layer.value);
    await wait(()=>q('#join61-count')?.checked);
    check(q('#join-field').value==='SC','count field');
    await click('#tools-preview');await wait(()=>q('#tools-apply:enabled')&&q('#join61-review'));
    const summary=Object.fromEntries(Object.entries(q('#join61-review').dataset).map(([k,v])=>[k,+v]));
    await click('#join61-empty');
    await wait(()=>q('tbody[data-preview]').closest('table').ariaBusy==='false'&&
      document.querySelectorAll('tbody[data-preview] tr[aria-selected=true]').length===summary.unmatched);
    return summary;
  }
  if(step==='save'){
    await click('#tools-apply');
    await wait(()=>ready()&&field('SC')&&q('#join-toggle'));
    return values(['SC']);
  }
  if(step==='layers'){
    await wait(()=>q('#layer-active')?.title.includes('Chicago grid'));
    return Array.from(q('#layer-active').options,o=>o.textContent);
  }
  throw Error(step);
}

async function visitGridExtent(h){
  await h.load('Carjackings',1412);
  await h.grid();
  const input=await h.table(driveGridExtent,'inputs',h.files);
  await h.capture('gridfile');
  const cells=await h.table(driveGridExtent,'create');
  const layers=await h.toolbar(driveGridExtent,'layers');
  const join=await h.table(driveGridExtent,'count');
  const empty=await h.selected(join.unmatched);
  await h.capture('quadrat');
  const counts=await h.table(driveGridExtent,'save');
  const retained=await h.selected(join.unmatched);
  await h.capture('gridcounts');
  return {passed:true,input,cells,layers,join,empty,counts,retained};
}
module.exports={visitGridExtent};
