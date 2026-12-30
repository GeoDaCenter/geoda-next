// Run in the Table renderer after opening ChicagoCCA and Table > Merge.
// Feed real rows as [GEOID,TOT_POP,MEDINC,GEOG]. Deliberately reverse file
// order to distinguish a successful key join from an accidental row join.
async function driveTableMerge(profiles,{apply=false,select=false}={}) {
  const q=s=>document.querySelector(s);
  const sleep=()=>new Promise(r=>setTimeout(r,25));
  async function wait(check,label) {
    for(let i=0;i<640;i++) {
      const error=q('#tools-ready .tool-error');
      if (error) throw Error(error.textContent);
      if (check()) return;
      await sleep();
    }
    throw Error('Merge waiting for '+label);
  }
  async function click(button) {
    await wait(()=>q(button) && !q(button).disabled,button);
    const el=q(button);
    el.scrollIntoView({block:'nearest',inline:'nearest'});
    await sleep();
    const box=el.getBoundingClientRect();
    if(!el.contains(document.elementFromPoint(box.left+box.width/2,box.top+box.height/2)))
      throw Error('Covered button '+button);
    el.click();
    await sleep();
  }
  await wait(()=>q('#tools-ready[data-tool=merge][data-ready=true]'),'data sources');
  const names=['GEOID','TOT_POP','MEDINC','GEOG'];
  const rows=profiles.slice().reverse().map(([id,pop,income,name])=>
    [id,pop,income,'"'+name.replaceAll('"','""')+'"'].join(','));
  const file=new File([[names.join(','),...rows].join('\n')],'Chicago_CCA_profiles_2020.csv',{type:'text/csv'});
  const upload=new DataTransfer();
  upload.items.add(file);
  q('#data-files').files=upload.files;
  q('#data-files').dispatchEvent(new Event('change',{bubbles:true}));
  await click('#merge-csv-ok');
  await wait(()=>q('#merge-source')?.value==='overlay' && q('#merge-exclude')?.options.length===4,'CSV schema');
  if (q('#merge-current').value!=='area_num_1' || q('#merge-import').value!=='GEOID')
    throw Error('Expected Chicago key names');
  await click('#merge-all');
  if(q('#merge-include').options.length!==4) throw Error('Expected all four profile variables');
  const fields=Array.from(document.querySelectorAll('[data-merge-field]'),input=>input.value);
  if (fields.length!==4 || fields.some((f,i)=>f===names[i])) throw Error('Duplicate field names were not remapped');
  await click('#tools-preview');
  await wait(()=>q('#tools-apply:enabled') && q('[data-preview]'),'merged preview');
  const result=Array.from(q('[data-preview]').rows,row=>Array.from(row.cells,c=>c.textContent));
  const index=new Map(profiles.map(r=>[String(r[0]),r.map(String)]));
  if (result.length!==77 || !q('[data-merge-summary]').textContent.includes('77 matched') ||
      result.some(([key,...values])=>JSON.stringify(index.get(key))!==JSON.stringify(values)))
    throw Error('Wrong joined profile');
  if (select) {
    await click('[data-preview] tr[data-key="35"]');
    await wait(()=>q('[data-preview] tr[data-key="35"]')?.ariaSelected==='true','linked Douglas selection');
  }
  await click(apply?'#tools-apply':'#tools-close');
  if(apply){
    // The selected key is already visible in the preview. Wait for the
    // committed table before requesting an aggregate on the new epoch.
    await wait(()=>!q('#tools-ready')&&q('tbody[data-epoch]')&&
      fields.every(name=>q('button[data-column="'+name+'"]')),'committed fields');
  }
  return {fields,result};
}
module.exports={driveTableMerge};
