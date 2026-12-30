// Vol. I Fig. 2.22: retain the time group and distinguish an empty period from an unmatched ID.
async function mergePeriods({call,toolbar,menu,drive,capture,save,reopen}){
  let epoch=await require('./classic-menus.cjs').sample(toolbar,call,'Oaxaca');
  if(menu)await toolbar(()=>localStorage.setItem('geoda-next.language','zh'));
  const wait=async f=>{for(let i=0;i<500;i++){const v=await f();if(v)return v;await new Promise(r=>setTimeout(r,23))}throw Error(String(f))};
  const fields=['p_PHA10','p_PHA20'];
  const read=async fields=>{
    const rows=[];
    for(const offset of [0,200,400])rows.push(...(await call('geoda_table_read',{epoch,fields,offset,limit:200})).rows);
    return rows;
  };
  const original=await read(fields);
  await call('geoda_time_group',{epoch,name:'p_PHA',fields:['p_PHA00',...fields],labels:['2000','2010','2020']});
  const merge=args=>call('geoda_table_merge',{epoch,...args});
  await merge({source:'csv'});
  const ui=await drive('table',async()=>{
    const q=s=>document.querySelector(s),tick=()=>new Promise(r=>setTimeout(r,26));
    const wait=async f=>{
      for(let i=0;i<400;i++){if(f())return;await tick()}
      throw Error(String(f)+' '+document.body.innerText.slice(-270));
    };
    await wait(()=>q('#tools-ready[data-ready=true] #data-files'));
    const files=new DataTransfer();
    files.items.add(new File(['ID,p_PHA10,p_PHA20\n20003,13,23\n20001,11,21\n29999,14,24\n20002,12,\n'],'Periods514.csv'));
    const el=q('#data-files');
    el.files=files.files;el.dispatchEvent(new Event('change',{bubbles:true}));
    await wait(()=>q('#merge-csv[open] #merge-csv-ok:enabled'));
    q('#merge-csv-ok').click();
    await wait(()=>q('#merge-exclude')?.length===3);
    if(q('#merge-import').value!=='ID'||q('#merge-current').value!=='ID')throw Error('Wrong default ID');
    const list=q('#merge-exclude');
    for(const option of list.options)option.selected=option.value!=='ID';
    list.dispatchEvent(new Event('change',{bubbles:true}));await tick();q('#merge-add').click();
    await wait(()=>q('#tools-preview:enabled'));
    const names=Array.from(document.querySelectorAll('[data-merge-field]'),e=>e.value);
    q('#tools-preview').click();
    await wait(()=>q('[data-merge-summary]'));
    const filter=q('.preview-pages select');
    filter.value='matchedMissing';filter.dispatchEvent(new Event('change',{bubbles:true}));
    await wait(()=>document.querySelectorAll('[data-preview] tr').length===1&&q('[data-preview] [data-key="20002"] td.missing'));
    return {names,label:filter.selectedOptions[0].textContent,summary:q('[data-merge-summary]').textContent};
  },'mergePeriods514');
  if(ui.names.join()!=='p_PHA10_1,p_PHA20_1'||ui.label!==(menu?'有缺失值的已匹配行':'Matched rows with missing values'))throw Error(JSON.stringify(ui));
  if(!menu&&!ui.summary.endsWith('1 unused import row'))throw Error(ui.summary);
  if(capture)await capture('table');
  const preview=(filter,params)=>call('geoda_table_preview',{epoch,filter,...params});
  const gaps=await preview('matchedMissing'),matched=await preview('matched'),absent=await preview('unmatched');
  const last=await preview('unmatched',{previewId:absent.previewId,page:5});
  if(gaps.totalMatches!==1||gaps.rows[0].key!=='20002'||!gaps.rows[0].matched||gaps.rows[0].values.join()!=='12,'||
     matched.totalMatches!==3||absent.totalMatches!==567||last.rows.length!==67||last.rows.some(r=>r.matched||r.values.some(v=>v!==null)))throw Error('Preview key masks');
  const plan={table:'overlay',mode:'key',currentKey:'ID',importKey:'ID',fields};
  for(const options of [{},{autoRename:true,targets:ui.names},{autoRename:true,fields:[fields[0],fields[0]]}])
    if(await merge({...plan,...options}).then(()=>true,()=>false))throw Error('Accepted conflicting fields');
  const p=await merge({...plan,autoRename:true});
  if(p.fields.join()!==ui.names.join()||p.matched!==3||p.unmatched!==567||p.unused!==1||
     p.sample.some(r=>r.matched!==['20001','20002','20003'].includes(r.keys[0])))throw Error(JSON.stringify(p));
  const applied=await merge({...plan,targets:p.fields,apply:true});
  epoch=applied.epoch;
  await save(wait);
  await toolbar(()=>{document.querySelector('[data-tool=CLOSE]').click();document.querySelector('.close-workspace [value=close]').click()});
  await wait(()=>toolbar(()=>!!document.querySelector('[data-tool=OPEN]:enabled')));
  await reopen();
  await wait(()=>toolbar(()=>!!document.querySelector('[data-tool=TABLE]:enabled')));
  epoch=(await call('geoda_workspace_state',{})).epoch;
  const rows=await read([...fields,...ui.names]);
  const values=new Map(original.map(r=>[r.key,r.values]));
  const expected={'20001':[11,21],'20002':[12,null],'20003':[13,23]};
  if(rows.length!==570||rows.some(r=>JSON.stringify(r.values)!==JSON.stringify([...values.get(r.key),...expected[r.key]??[null,null]])))throw Error('Restored periods');
  const info=field=>call('geoda_table_properties',{epoch,field});
  for(const [i,name] of fields.entries()){
    const old=await info(name),fresh=await info(ui.names[i]);
    if(old.group!=='p_PHA'||old.time!==String(2010+i*10)||fresh.group||fresh.missing!==567+i)throw Error(JSON.stringify([old,fresh]));
  }
  return {ui,rows:rows.length,unmatched:p.unmatched,unused:p.unused,gap:gaps.rows[0]};
}
module.exports={mergePeriods};
