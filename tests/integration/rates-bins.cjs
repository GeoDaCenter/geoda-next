async function hoverBin(){
  const root=document.querySelector('[data-distribution=CATMAX20]');
  const plot=root.querySelector('canvas[data-layer=fallback]');
  for(let i=0;i<150&&(plot.dataset.renderer==='pending'||plot.dataset.selected!=='99');i++)
    await new Promise(r=>setTimeout(r,25));
  if(plot.dataset.gpuError&&!plot.dataset.gpuError.includes('unavailable'))throw Error(plot.dataset.gpuError);
  const rect=plot.getBoundingClientRect();
  // Second of nine equal-width bars. Use a point near its base.
  plot.dispatchEvent(new PointerEvent('pointermove',{bubbles:true,clientX:rect.x+63+1.5*(rect.width-87)/9,clientY:rect.bottom-64}));
  // Fig. 7.6 shows nine unique values but reports a seven-interval
  // boundary (3.28571) for the second value. Check the actual value 2.
  const counts=[26,73,123,191,80,42,16,15,4];
  const mean=counts.reduce((s,n,i)=>s+n*(i+1),0)/570;
  const sd=Math.sqrt(counts.reduce((s,n,i)=>s+n*(i+1-mean)**2,0)/569);
  const distance=((2-mean)/sd).toFixed(3);
  for(let i=0;i<20;i++){
    const text=root.querySelector('.xp-caption').textContent;
    if(text.startsWith('Bin ')){
      if(text!=='Bin 2 · Value 2 · 73 observations · 12.8% · 73 selected · '+distance+' SD from mean')throw Error(text);
      return text;
    }
    await new Promise(r=>setTimeout(r,20));
  }
  throw Error('Missing histogram status '+root.querySelector('.xp-caption').textContent);
}
exports.hover=async(h,invoke)=>{
  await h.load('Oaxaca',570);
  const {epoch,revision}=await invoke('geoda_workspace_state',{});
  const {view}=await invoke('geoda_view_open',{epoch,kind:'HISTOGRAM',fields:['CATMAX20'],histogramMethod:'unique'});
  await invoke('geoda_class_select',{epoch,revision,id:view.id,mode:'replace',categories:[1,2]});
  if(h.attached)await h.attached('HISTOGRAM');
  const caption=await h.study(hoverBin);
  await h.capture('bin-status');
  return {caption};
};

// Reopen the embedded DuckDB projects without access to a source file.
exports.restore=async(h,invoke)=>{
  const results={};
  for(const [name,count,kinds] of [
    ['Ceara-Rates',184,['eb','mapOutput']],
    ['Oaxaca-Histogram',570,['HISTOGRAM']],
    ['Oaxaca-Linked',570,['mapView','HISTOGRAM']]
  ]){
    await h.load(name,count,'gda');
    let state;
    for(let i=0;i<160;i++){
      state=await invoke('geoda_workspace_state',{});
      if(kinds.every(k=>state.windows.some(w=>w.kind===k&&w.ready)))break;
      await new Promise(r=>setTimeout(r,40));
    }
    const views=kinds.map(k=>state.windows.find(w=>w.kind===k&&w.ready));
    if(views.some(w=>!w))throw Error('Missing restored windows in '+name+' '+JSON.stringify(state.windows).slice(0,350));
    const histogram=views.find(w=>w.kind==='HISTOGRAM');
    if(histogram&&(!histogram.options.binColumns||histogram.options.displayDigits!==3||
        histogram.options.showStats!==(name==='Oaxaca-Histogram')))throw Error('Distribution settings did not restore');
    if(name==='Oaxaca-Linked'&&(histogram.options.method!=='unique'||state.selectedCount!==99))
      throw Error('Linked selection not restored '+state.selectedCount);
    results[name]=views.map(w=>[w.kind,w.fields]);
    if(h.attached)for(const kind of kinds){
      await h.attached(kind);
      await h.capture(name+'-'+kind);
    }
  }
  return results;
};

// Vol. I Figs 6.9, 7.5 and 7.6. Exercise the same UI and tool contract on both hosts.
async function categoriesMenu(){
  const root=document.querySelector('[data-study=eb]');
  const map=root.querySelector('[data-rate-map]');
  map.dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,cancelable:true,clientX:180,clientY:150}));
  await new Promise(r=>requestAnimationFrame(r));
  const save=[...root.querySelectorAll('[role=menuitem]')].find(b=>b.textContent==='Save Categories…');
  if(!save)throw Error('Missing Save Categories');
  save.click();
  await new Promise(r=>requestAnimationFrame(r));
  if(root.querySelector('[data-save-rates]').textContent!=='Save Categories')throw Error('Missing category mode');
}
exports.rates=async(h,invoke)=>{
  await h.load('Ceara',184);
  const state=()=>invoke('geoda_workspace_state',{});
  const {epoch,revision}=await state();
  const {view}=await invoke('geoda_view_open',{epoch,kind:'eb',fields:['acu_zik_3q','pop_zikv'],
    rateScale:100000,classification:'geoquantile',classes:6,referenceRate:'rate'});
  let peer;
  for(let i=0;i<160&&!peer;i++){
    peer=(await state()).windows.find(w=>w.sourceId===view.id&&w.ready&&w.role==='referenceRate');
    if(!peer)await new Promise(r=>setTimeout(r,40));
  }
  if(!peer||peer.id===view.id)throw Error('Missing separate raw rate map');
  const counts=v=>v.summary.legend.map(b=>b.count);
  const raw=counts(peer),smoothed=counts(view);
  if(raw.join()!=='0,0,0,152,1,31'||smoothed.join()!=='31,30,31,31,30,31')throw Error(JSON.stringify({raw,smoothed}));
  const brush=await invoke('geoda_class_select',{epoch,revision,id:peer.id,categories:[4],mode:'replace'});
  if(brush.selectedCount!==152)throw Error('Raw rate membership '+brush.selectedCount);
  if(h.attached)await h.attached('mapOutput');
  await h.capture('raw-categories');
  if(h.attached)await h.attached('eb');
  await h.study(categoriesMenu);
  await h.capture('eb-categories');
  const read=async(id,offset)=>(await invoke('geoda_analysis_rows',{epoch,id,offset,limit:100})).rows;
  const rows=[...await read(peer.id,0),...await read(peer.id,100)];
  if(rows.length!==184||rows.some(r=>(r.value===0)!==(r.category===4)))throw Error('Lost empty classes');
  const saved=await invoke('geoda_rate_save',{epoch,id:peer.id,field:'RATE_RAW',categoryField:'CAT_RAW'});
  const written=[];
  for(const offset of [0,100])written.push(...(await invoke('geoda_table_read',{
    epoch:saved.epoch,fields:saved.fields,offset,limit:100
  })).rows);
  if(written.length!==184||written.some((r,i)=>r.key!==rows[i].key||Number(r.values[1])!==rows[i].category||
     Math.abs(Number(r.values[0])-rows[i].value)>1e-6))throw Error('Incorrect saved rates or classes');
  return {raw,smoothed,selected:brush.selectedCount,fields:saved.fields,rows:written.length};
};
async function selectColumn(){
  const b=document.querySelector('[data-bin-column="2"]');
  if(!b||b.getAttribute('aria-label')!=='Select bin 2, 0 selected of 73')throw Error('Wrong bin column');
  b.click();
}
exports.histogram=async(h,invoke)=>{
  await h.load('Oaxaca',570);
  const state=()=>invoke('geoda_workspace_state',{});
  const {epoch}=await state();
  const {view}=await invoke('geoda_view_open',{epoch,kind:'HISTOGRAM',fields:['ppov_20'],intervals:7,
    binColumns:true,displayDigits:3,axisDigits:1,showStats:true,multicolor:true});
  const {id}=view;
  const counts=v=>v.summary.bins.map(b=>b.count);
  const seven=counts(view);
  if(seven.join()!=='13,20,34,53,94,144,212')throw Error(seven.join());
  if(h.attached)await h.attached('HISTOGRAM');
  await h.capture('histogram-statistics');
  const {view:unique}=await invoke('geoda_view_update',{epoch,id,fields:['CATMAX20'],histogramMethod:'unique'});
  const nine=counts(unique);
  if(!unique.options.binColumns||nine.join()!=='26,73,123,191,80,42,16,15,4')throw Error(nine.join());
  if(h.attached)await h.attached('HISTOGRAM');
  await h.study(selectColumn);
  await h.selected(73);
  const {revision}=await state();
  const brush=(revision,mode,categories)=>invoke('geoda_class_select',{epoch,id,revision,mode,categories});
  const both=await brush(revision,'add',[1]);
  if(both.selectedCount!==99)throw Error('Expected 99');
  await h.capture('histogram-linked');
  const rows=[];
  for(let offset=0;offset<570;offset+=100)rows.push(...(await invoke('geoda_analysis_rows',{epoch,id,offset,limit:100})).rows);
  const keys=rows.filter(r=>r.category<=2).map(r=>r.key);
  if(rows.length!==570||rows.some(r=>r.value!==r.category)||keys.length!==99||
    keys.some(k=>!both.selectedKeys.includes(k)))throw Error('Rows disagree with histogram');
  const second=await brush(both.revision,'subtract',[1]);
  if(second.selectedCount!==73)throw Error('Subtract failed');
  const large=await brush(second.revision,'replace',[3,4]);
  if(large.selectedCount!==314)throw Error('Brush was truncated');
  return {seven,nine,rows:rows.length,selected:[both.selectedCount,second.selectedCount,large.selectedCount]};
};
