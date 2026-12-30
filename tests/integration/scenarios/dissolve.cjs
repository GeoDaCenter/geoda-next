// GeoDa I Fig. 3.16. Dissolve 77 Chicago areas into nine districts.
async function dissolve({call,toolbar,menu,drive,capture,exportFormat}){
  const epoch=await require('./classic-menus.cjs').sample(toolbar,call,'ChicagoCCA');
  if(menu)await toolbar(()=>localStorage.setItem('geoda-next.language','zh'));
  const group='districtno',fields=['2000_POP','2010_POP','TOT_POP'];
  const input=await call('geoda_table_read',{epoch,fields:[group,...fields],limit:100});
  const reference=Array.from({length:9},(_,i)=>{
    const records=input.rows.filter(r=>r.values[0]===i+1);
    return [i+1,records.length,...fields.map((_,j)=>records.reduce((sum,r)=>sum+r.values[j+1],0))];
  });
  const same=(x,y)=>{if(JSON.stringify(x)!==JSON.stringify(y))throw Error(JSON.stringify([x,y]).slice(0,700))};
  if(menu)menu('Tools','table-spatial');
  else{
    await toolbar(()=>document.querySelector('[data-menu=Tools]').click());
    await toolbar(()=>document.querySelector('[data-command=tools-dissolve]').click());
  }
  const choices=await drive('table',async()=>{
    const q=s=>document.querySelector(s);
    const wait=async f=>{
      for(let i=0;i<400;i++){if(f())return;if(q('.tool-error'))throw Error(q('.tool-error').innerText);await new Promise(r=>setTimeout(r,25))}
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
    if(!q('#spatial-group').value||q('.aggregate-methods input:checked')||!q('#tools-preview:disabled')||q('#agg-available').disabled)throw Error('Initial method');
    await set('#spatial-group','districtno');
    await click('#agg-all');await click('#agg-none');
    if(q('#agg-included').length)throw Error('Transfer all');
    await set('#agg-available','WHITE');await click('#agg-add');
    await set('#agg-included','WHITE');await click('#agg-remove');
    for(const name of ['2000_POP','2010_POP','TOT_POP']){
      await set('#agg-available',name);await click('#agg-add');
    }
    if(!q('#aggregate-file:disabled'))throw Error('Missing method');
    if(q('.aggregate-methods').offsetWidth)await click('[name=aggregate-method][value=sum]');
    else await set('#join-aggregate','sum');
    await set('#spatial-name','District228');
    const label=q('#aggregate-file').textContent;
    await click('#aggregate-file');
    await click('#export-cancel');
    if(q('#agg-included').length!==3||q('#join-aggregate').value!=='sum'||q('#spatial-group').value!=='districtno')throw Error('Cancel');
    const fields=Array.from(q('#agg-included').options,o=>o.value);
    await click('#aggregate-file');
    await wait(()=>q('#export-save:enabled'));
    if(q('#export-crs').value!=='4326'||q('#export-format').value!=='shp'||q('#export-project'))throw Error('CRS');
    return {label,fields};
  },'dissolve228');
  same(choices,{label:menu?'融合…':'Dissolve…',fields});
  if(capture)await capture('table');
  const wait=async(f,l)=>{
    for(let i=0;i<500;i++){if(await f())return;await new Promise(r=>setTimeout(r,30))}
    throw Error(l);
  };
  const zip=await exportFormat('District228.zip',wait);
  if(!zip.startsWith('UEs'))throw Error('Expected a ZIP');
  const preview=await drive('table',async()=>{
    const q=s=>document.querySelector(s);
    q('#export-cancel').click();
    await new Promise(requestAnimationFrame);
    q('#tools-preview').click();
    for(let i=0;i<400;i++){
      if(q('.tool-error'))throw Error(q('.tool-error').textContent);
      if(q('#tools-apply:enabled')){
        const rows=Array.from(document.querySelectorAll('tbody[data-preview] tr'));
        rows[0].click();
        return rows.map(r=>[+r.cells[0].textContent,...Array.from(r.cells).slice(2).map(c=>Number(c.textContent))]);
      }
      await new Promise(r=>setTimeout(r,25));
    }
    throw Error('No linked result');
  },'link');
  same(preview,reference);
  const state=()=>call('geoda_workspace_state',{});
  await wait(async()=>(await state()).selectedCount===12,'District 1');
  const run=params=>call('geoda_dissolve',{epoch,group,fields,aggregate:'sum',output:'District228',...params});
  for(const bad of [{aggregate:'count'},{fields:[group]},{fields:['TOT_POP','TOT_POP']},{group:'absent'}]){
    let rejected=false;try{await run(bad)}catch{rejected=true}
    if(!rejected)throw Error('Accepted '+JSON.stringify(bad));
  }
  const groups=await run({});
  same(groups.sample.map(r=>[r.group,r.count,...r.values]),reference);
  if(groups.applied||groups.total!==9||groups.sample.some(r=>!/Polygon$/.test(r.geometry)||r.truncated))throw Error('Groups');
  same((await state()).selectedKeys.sort(),groups.sample[0].keys.sort());
  same(groups.sample.flatMap(r=>r.keys).sort(),input.rows.map(r=>r.key).sort());
  const applied=await run({apply:true});
  const layers=(await state()).layers;
  if(!applied.applied||!layers.some(l=>l.name==='District228'&&l.rows===9))throw Error(JSON.stringify(layers));
  return {choices,reference,layers,zip};
}
module.exports={dissolve};
