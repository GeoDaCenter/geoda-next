async function ebLisa({call,toolbar,menu,drive,capture,captureOnly}){
  const start=await require('./classic-menus.cjs').sample(toolbar,call,'Oaxaca');
  if(menu)await toolbar(()=>{localStorage.setItem('geoda-next.language','zh');window.dispatchEvent(new Event('geoda-next.language'))});
  const state=()=>call('geoda_workspace_state',{});
  const wait=async f=>{
    for(let i=0;i<400;i++){
      const r=await f();if(r)return r;
      await new Promise(r=>setTimeout(r,25));
    }
    throw Error(String(f));
  };
  const epoch=start;
  const labels=['2000','2010','2020'];
  for(const name of ['p_P614NS','p_PJOB','p_PHA','p_CAR'])
    await call('geoda_time_group',{epoch,name,labels,fields:labels.map(v=>name+v.slice(-2))});
  await call('geoda_time_seek',{epoch,index:2});
  if(menu)menu('Space','ebLocal');
  else{
    await toolbar(()=>document.querySelector('[data-tool=lisa-menu]').click());
    await wait(()=>toolbar(()=>!!document.querySelector('[data-command=ebLocal]')));
    await toolbar(()=>document.querySelector('[data-command=ebLocal]').click());
  }
  const lists=await drive('study',async()=>{
    const q=s=>document.querySelector('[data-study=ebLocal] '+s);
    const wait=async f=>{for(let j=0;j<170;j++){if(f())return;await new Promise(r=>setTimeout(r,20))}throw Error(String(f))};
    await wait(()=>q('#lisa26-next'));
    const a=q('#moran24-variable-0'),b=q('#moran24-variable-1'),x=q('#moran24-period-0'),y=q('#moran24-period-1');
    const set=(el,v)=>{el.value=v;el.dispatchEvent(new Event('change',{bubbles:true}))};
    if(a.size<10||b.size<10||a.getBoundingClientRect().right>b.getBoundingClientRect().left||a.getBoundingClientRect().width<130)throw Error('Two columns');
    set(x,'1');set(y,'0');await wait(()=>x.value==='1'&&y.value==='0');
    set(a,'p_PHA00');set(b,'p_PHA00');
    await wait(()=>a.selectedOptions[0]?.text==='p_PHA (2010)'&&b.selectedOptions[0]?.text==='p_PHA (2000)'&&!q('#lisa26-next').disabled);
    set(y,'1');await wait(()=>q('#lisa26-next').disabled);
    set(y,'0');set(a,'DIS20');set(b,'PTOT20');
    await wait(()=>a.value==='DIS20'&&b.value==='PTOT20'&&!q('#lisa26-next').disabled);
    if(!q('[data-rate] button[type=button]')||x.value!=='1'||y.value!=='0')throw Error('Independent date state');
    if(a.options.length!==402||b.options.length!==402)throw Error('Grouped candidate count');
    await wait(()=>a.scrollTop>0&&b.scrollTop>0);
    return [a.options.length,b.options.length];
  },'ebLisa310');
  if(capture)await capture('rates','[data-rate] .rate-variables');
  if(captureOnly)return {lists};
  const map=await drive('study',async()=>{
    const q=s=>document.querySelector('[data-study=ebLocal] '+s);
    const wait=async f=>{for(let j=0;j<250;j++){if(f())return;await new Promise(r=>setTimeout(r,20))}throw Error(String(f)+' '+q('[role=alert]')?.textContent)};
    q('#lisa26-next').click();await wait(()=>q('#lisa26-run'));
    if(!q('#lisa26-show-cluster').checked||q('#lisa26-show-scatter').checked||q('#lisa26-show-significance').checked)throw Error('Outputs');
    q('#lisa26-show-significance').click();q('#lisa26-show-scatter').click();
    await wait(()=>q('#lisa26-show-significance').checked&&q('#lisa26-show-scatter').checked);
    q('#lisa26-run').click();await wait(()=>q('[data-lisa-cluster="4"]'));
    const title=q('.lisa-bar h3').textContent;
    q('.lm-canvas svg').dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,cancelable:true}));
    await wait(()=>q('#lisa26-save'));q('#lisa26-save').click();await wait(()=>q('.lisa-save'));
    const names=Array.from(q('.lisa-save').querySelectorAll('input[type=text]'),x=>x.value);
    if(names.join()!=='LISA_I,LISA_CL,LISA_P,LISA_EB'||q('.lisa-save input[type=checkbox]:not(:checked)'))throw Error(names);
    q('#lisa26-done').click();
    return {title,names};
  },'ebLisa310');
  const windows=await wait(async()=>{
    const items=(await state()).windows.filter(w=>w.ready);
    return items.some(w=>w.role==='localScatter')&&items.some(w=>w.role==='significance')&&items;
  });
  const plot=windows.find(w=>w.role==='localScatter'),sig=windows.find(w=>w.role==='significance');
  const source=windows.find(w=>w.id===plot.sourceId);
  if(sig.sourceId!==source.id||!map.title.includes('DIS20 / PTOT20 (999 ')||!sig.title.includes('DIS20 / PTOT20 (999 ')||
     source.summary.counts.join()!=='426,47,69,12,16'||source.summary.cuts.join()!=='426,91,37,16'||
     plot.summary.axes[0]!=='DIS20 / PTOT20'||Math.abs(plot.summary.i-.2680213881960578)>1e-11)
    throw Error(JSON.stringify([map.title,sig.title,source.summary.counts,source.summary.cuts,plot.summary]));
  if(capture)await capture('plot','.mor-root');
  const expected=await call('geoda_moran_results',{epoch,id:plot.id});
  const names=await drive('study',async()=>{
    const q=s=>document.querySelector('.mor-root '+s);
    const wait=async f=>{for(let j=0;j<180;j++){if(f())return;await new Promise(r=>setTimeout(r,20))}throw Error(String(f))};
    q('#moran23-options').click();await wait(()=>q('#moran23-save'));q('#moran23-save').click();await wait(()=>q('#moran23-apply'));
    const fields=Array.from(document.querySelectorAll('.mor-root [data-moran-output] input[type=text]'),x=>x.value);
    if(fields.join()!=='MORAN_STD,MORAN_LAG,MORAN_EB')throw Error(fields);
    q('#moran23-apply').click();
    return fields;
  },'linkedDiff308');
  const changed=await wait(async()=>{const s=await state().catch(e=>{if(!/busy|StaleEpoch/i.test(e.message))throw e});return s?.columns.includes('MORAN_EB')&&s});
  const {rows}=await call('geoda_table_read',{epoch:changed.epoch,fields:names,limit:100});
  if(rows.length!==100||rows.some(({key,values:[z,lag,eb]},i)=>{
    const r=expected.rows[i];return key!==r.key||eb!==r.derived||z!==r.z||lag!==r.lag;
  }))throw Error('Wrong saved EB data');
  return {lists,map,cuts:source.summary.cuts,counts:source.summary.counts,i:plot.summary.i,names,checked:rows.length};
}
module.exports={ebLisa};
