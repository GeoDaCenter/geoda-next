async function localVariants({menu,toolbar,call,drive,capture,save,reopen}){
  const wait=async(f,label)=>{
    for(let i=0;i<410;i++){if(await f())return;await new Promise(r=>setTimeout(r,25))}
    throw Error('localVariants: '+(label||f));
  };
  const state=()=>call('geoda_workspace_state',{});
  const epoch=await require('./classic-menus.cjs').sample(toolbar,call,'Oaxaca');
  const kind='medianLocal';
  const fields=['p_PHA20','p_PHA10'];
  let caught=false;
  try{await call('geoda_view_open',{epoch,kind:'diffLocal',fields})}catch(e){caught=/time group/.test(e.message)}
  if(!caught)throw Error('Ungrouped dates accepted');
  await call('geoda_time_group',{epoch,name:'p_PHA',fields:['p_PHA00','p_PHA10','p_PHA20'],labels:['2000','2010','2020']});
  if(menu){
    await toolbar(()=>localStorage.setItem('geoda-next.language','zh'));
    menu('Space','medianLocal');
  }else{
    await toolbar(()=>document.querySelector('[data-tool=lisa-menu]').click());
    await wait(()=>toolbar(()=>!!document.querySelector('[data-command=medianLocal]')));
    await toolbar(()=>document.querySelector('[data-command=medianLocal]').click());
  }
  await drive('study',async()=>{
    const q=s=>document.querySelector('[data-study=medianLocal] '+s);
    const wait=async f=>{
      for(let i=0;i<300;i++){if(f())return;await new Promise(r=>setTimeout(r,20))}
      throw Error(String(f)+' '+q('[role=alert]')?.textContent);
    };
    async function set(s,v){
      const el=q(s);Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el),'value').set.call(el,v);el.dispatchEvent(new Event(el.tagName==='INPUT'?'input':'change',{bubbles:true}));
      await wait(()=>q(s).value===v);
    }
    await wait(()=>q('#lisa26-next'));
    await set('#lisa27-variable','p_PHA00');
    await set('#lisa27-period','p_PHA10');
    q('#lisa26-next').click();
    await wait(()=>q('#lisa26-run'));
    if(q('#lisa26-show-scatter')||!q('#lisa26-show-cluster').checked||q('#lisa26-show-significance').checked)throw Error('Map choices');
    q('.lisa-outputs summary').click();
    await set('#lisa26-permutations','99999');
    q('#lisa26-run').click();
  },'localVariants192');
  const find=async k=>(await state()).windows.find(w=>w.kind===k&&w.ready);
  await wait(async()=>!!await find(kind),'median');
  const m=await find(kind);
  if(m.summary.counts.join()!=='471,35,49,10,5'||m.summary.cuts.join()!=='471,60,29,9,0,1')throw Error('Median '+JSON.stringify(m.summary));
  if(capture)await capture('median');
  const {view:x}=await call('geoda_view_update',{epoch,id:m.id,permutations:999,separateMedians:true});
  const c=x.summary.center;
  if(c.reference[1]!==c.lag||c.z===c.lag)throw Error('Independent medians');
  const options={epoch,permutations:99999,seed:123456789,ranges:6};
  const {view:d}=await call('geoda_view_open',{...options,kind:'diffLocal',fields,significance:true});
  const {view:b}=await call('geoda_view_open',{...options,kind:'ebLocal',fields:['DIS20','PTOT20']});
  if(d.summary.counts.join()!=='412,57,78,11,12'||d.summary.cuts.join()!=='412,92,51,13,2,0'||b.summary.counts.join()!=='424,50,67,11,18')throw Error(JSON.stringify([d.summary.counts,d.summary.cuts,b.summary.counts]));
  const legacy=require('../../reference/lisa50-legacy.json').cases;
  for(const w of [b,d]){
    const page=await call('geoda_lisa_map',{epoch,id:w.id,map:'cluster',output:'rows',page:5});
    if(page.rows.length!==70||page.rows.some(({p,local},j)=>p!==legacy[w.kind].p[500+j]||Math.abs(local-legacy[w.kind].local[500+j])>1e-12))throw Error(w.kind+' vs classic');
  }
  await save(wait);
  await toolbar(()=>{document.querySelector('[data-tool=CLOSE]').click();document.querySelector('.close-workspace [value=close]').click()});
  await wait(()=>toolbar(()=>!!document.querySelector('[data-tool=OPEN]:enabled')));
  await reopen();
  await wait(()=>toolbar(()=>!!document.querySelector('[data-tool=TABLE]:enabled')));
  await wait(async()=>!!(await find(kind))&&!!(await find('diffLocal'))&&!!(await find('ebLocal')),'restore variants');
  const a=await find(kind),f=await find('diffLocal'),e=await find('ebLocal');
  if(!a.options.separateMedians||f.fields.join()!==fields.join()||e.summary.significant!==146)throw Error('Restore');
  const out=await call('geoda_lisa_save',{epoch:f.id.split('/')[0],id:f.id,derivedField:'DIFF_VAL2'});
  const table=await call('geoda_table_read',{epoch:out.epoch,fields:[...fields,'DIFF_VAL2'],limit:25});
  if(table.rows.some(({values:[one,two,diff]})=>Math.abs(one-two-diff)>1e-10||!Number.isFinite(diff)))throw Error('Time direction');
  return {median:m.summary.significant,diff:d.summary.significant,eb:b.summary.significant,rows:out.rows,restored:3};
}
module.exports={localVariants};
