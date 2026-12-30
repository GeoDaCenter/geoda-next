// GeoDa I §3.5, Figure 3.18. The three population columns are in census order.
async function tableAggregate({call,toolbar,menu,drive,capture,exportFormat}){
  const epoch=await require('./classic-menus.cjs').sample(toolbar,call,'ChicagoCCA');
  if(menu)await toolbar(()=>localStorage.setItem('geoda-next.language','zh'));
  const group='districtno',fields=['2000_POP','2010_POP','TOT_POP'];
  const book=[
    [1,12,487735,453704,470570],[2,5,316830,302404,316777],[3,6,283845,276594,277922],
    [4,3,98708,131157,156702],[5,9,537987,481491,469746],[6,12,414936,389547,363731],
    [7,12,299422,257920,262896],[8,6,191393,177988,176055],[9,12,264812,224793,214123]
  ];
  const same=(x,y)=>{if(JSON.stringify(x)!==JSON.stringify(y))throw Error(JSON.stringify([x,y]).slice(0,700))};
  const summarize=opts=>call('geoda_table_aggregate',{epoch,group,fields,aggregate:'sum',...opts});
  // The current Chicago file and Fig. 3.18 differ by 22 people in 2020.
  // Check each vintage separately. Never adjust the data to the screenshot.
  const input=await call('geoda_table_read',{epoch,fields:[group,...fields],limit:100});
  const reference=book.map(([id])=>{
    const records=input.rows.filter(row=>row.values[0]===id);
    return [id,records.length,...fields.map((_,i)=>records.reduce((s,r)=>s+r.values[i+1],0))];
  });
  same(reference.map(r=>r.slice(0,4)),book.map(r=>r.slice(0,4)));
  const differences=reference.map((r,i)=>book[i][4]-r[4]);
  same(differences,[4,2,2,1,3,3,2,1,4]);
  const result=await summarize({});
  same(result.columns,[group,'AGG_COUNT',...fields]);
  same(result.rows.map(r=>r.values),reference);
  if(result.total!==9||new Set(result.rows.flatMap(r=>r.keys)).size!==77||result.rows.some(r=>r.truncated))throw Error('Keys');
  for(const bad of [{aggregate:'count'},{fields:[group]},{fields:['TOT_POP','TOT_POP']},{group:'absent'}]){
    let rejected=false;try{await summarize(bad)}catch{rejected=true}
    if(!rejected)throw Error('Accepted '+JSON.stringify(bad));
  }
  const avg=await summarize({aggregate:'avg',offset:8,limit:1});
  same(avg.rows[0].values,reference[8].map((n,i)=>i<2?n:n/12));
  if(menu)menu('Table','table-group');
  else{
    await toolbar(()=>document.querySelector('[data-menu=Table]').click());
    await toolbar(()=>document.querySelector('[data-command=table-group]').click());
  }
  const choices=await drive('table',async()=>{
    const q=s=>document.querySelector(s);
    const wait=async f=>{
      for(let i=0;i<400;i++){if(f())return;await new Promise(r=>setTimeout(r,25))}
      throw Error(String(f)+' '+q('#tools-ready')?.innerText);
    };
    const click=async s=>{await wait(()=>q(s)&&!q(s).disabled);q(s).click();await new Promise(requestAnimationFrame)};
    const set=async(s,v)=>{
      const el=q(s);
      Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el),'value').set.call(el,v);
      el.dispatchEvent(new Event(el.tagName==='INPUT'?'input':'change',{bubbles:true}));
      await new Promise(requestAnimationFrame);
    };
    await wait(()=>q('#tools-ready[data-ready=true]')&&q('#agg-available'));
    if(!q('#aggregate-group').value||!q('#agg-available').disabled||!q('#agg-add').disabled||q('#aggregate-run').disabled)throw Error('Count');
    await set('#aggregate-group','districtno');
    if(q('.aggregate-methods').offsetWidth)await click('[name=aggregate-method][value=sum]');
    else await set('#join-aggregate','sum');
    if(!q('#aggregate-run').disabled)throw Error('Empty aggregate');
    const rect=s=>q(s).getBoundingClientRect();
    if(rect('#agg-available').right>rect('#agg-all').left||rect('#agg-all').right>rect('#agg-included').left||rect('#agg-available').height<112)throw Error('Variable list layout');
    await click('#agg-all');
    if(q('#agg-included option[value=districtno]')||!q('#agg-included').length)throw Error('Group in measures');
    await click('#agg-none');
    for(const name of ['2000_POP','2010_POP','TOT_POP']){
      await set('#agg-available',name);
      await click('#agg-add');
    }
    const label=q('#aggregate-file').textContent,methods=Array.from(q('#join-aggregate').options,o=>o.textContent);
    await click('#aggregate-file');
    if(q('#export-crs')||q('#export-project')||q('#export-format').options.length!==8)throw Error('Table formats');
    await click('#export-cancel');
    if(q('#aggregate-group').value!=='districtno'||q('#agg-included').length!==3||q('#join-aggregate').value!=='sum')throw Error('Cancel');
    await click('#aggregate-file');
    await set('#export-name','District223');
    await wait(()=>q('#export-save:enabled'));
    if(rect('#export-save').bottom>rect('.tool-workspace footer').bottom)throw Error('Save button behind footer');
    return {label,methods};
  },'groups223');
  if(choices.label!==(menu?'聚合…':'Aggregate…'))throw Error(JSON.stringify(choices));
  if(capture)await capture('table');
  const wait=async(f,l)=>{
    for(let i=0;i<500;i++){if(await f())return;await new Promise(r=>setTimeout(r,30))}
    throw Error(l);
  };
  const csv=atob(await exportFormat('District223.csv',wait)).trim().split(/\r?\n/);
  same(csv.slice(1).map(line=>line.replaceAll('"','').split(',').map(Number)),reference);
  const first=await drive('table',async()=>{
    const q=s=>document.querySelector(s);
    q('#export-cancel').click();
    await new Promise(requestAnimationFrame);
    q('#aggregate-run').click();
    for(let i=0;i<400;i++){
      const r=q('tbody[data-sql] tr');
      if(r&&r.closest('table').ariaBusy==='false'){
        r.click();
        return Array.from(r.cells,c=>Number(c.textContent)).slice(0,5);
      }
      await new Promise(r=>setTimeout(r,25));
    }
    throw Error('No linked result');
  },'pick');
  same(first,reference[0]);
  await wait(async()=>(await call('geoda_workspace_state',{})).selectedCount===12,'District 1');
  const {selectedKeys}=await call('geoda_workspace_state',{});
  same(selectedKeys.sort(),result.rows[0].keys.sort());
  return {choices,differences,rows:result.total,first,linked:selectedKeys.length,csv:csv.length-1};
}
module.exports={tableAggregate};
