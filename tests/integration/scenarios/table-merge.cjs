// GeoDa I, Fig. 2.22. A reversed table makes a row-order join visibly different.
async function tableMerge({call,toolbar,menu,drive,capture}){
  const epoch=await require('./classic-menus.cjs').sample(toolbar,call,'ChicagoCCA');
  if(menu)await toolbar(()=>localStorage.setItem('geoda-next.language','zh'));
  const source=await call('geoda_table_read',{epoch,fields:['area_num_1','TOT_POP'],limit:100});
  if(menu)menu('Table','table-merge');
  else{
    await toolbar(()=>document.querySelector('[data-menu=Table]').click());
    await toolbar(()=>document.querySelector('[data-command=table-merge]').click());
  }
  const choices=await drive('table',async()=>{
    const q=s=>document.querySelector(s);
    const wait=async f=>{
      for(let i=0;i<500;i++){if(f())return;await new Promise(r=>setTimeout(r,25))}
      throw Error(String(f)+' '+q('#tools-ready')?.innerText);
    };
    const click=async s=>{await wait(()=>q(s)?.matches(':enabled'));q(s).click();await new Promise(requestAnimationFrame)};
    const pick=async(s,v)=>{
      const el=q(s);el.value=v;el.dispatchEvent(new Event('change',{bubbles:true}));await new Promise(requestAnimationFrame);
    };
    await wait(()=>q('#tools-ready[data-tool=merge][data-ready=true]')&&q('#merge-current'));
    if(!q('#merge-key:checked:disabled')||!q('#merge-columns:checked')||!q('#tools-preview:disabled'))throw Error('Empty plan');
    const features=Array.from({length:77},(_,i)=>{
      const id=77-i,x=-87+i/1000;
      return {type:'Feature',properties:{GEOID:id,TOT_POP:1000+id,year224:2020},geometry:{type:'Polygon',
        coordinates:[[[x,41],[x+.0005,41],[x+.0005,41.001],[x,41.001],[x,41]]]}};
    });
    const upload=new DataTransfer();
    upload.items.add(new File([JSON.stringify({type:'FeatureCollection',features})],'Chicago224.geojson',{type:'application/geo+json'}));
    q('#data-files').files=upload.files;
    q('#data-files').dispatchEvent(new Event('change',{bubbles:true}));
    await wait(()=>q('#merge-source')?.value==='overlay'&&q('#merge-exclude')?.length===3);
    const keys=[q('#merge-current').value,q('#merge-import').value];
    if(keys.join()!=='area_num_1,GEOID'||!q('#stack45-overwrite:disabled'))throw Error('Keys '+keys);
    const rect=s=>q(s).getBoundingClientRect();
    if(rect('#merge-exclude').right>rect('#merge-all').left||rect('#merge-all').right>rect('#merge-include').left||rect('#merge-include').height<112)throw Error('Layout');
    await pick('#merge-exclude','TOT_POP');await click('#merge-add');
    await pick('#merge-include','TOT_POP');await click('#merge-remove');
    if(!q('#tools-preview:disabled'))throw Error('Empty fields');
    await click('#merge-order');await click('#merge-all');
    if(!q('#merge-current:disabled')||!q('#merge-import:disabled')||!q('#tools-preview:enabled'))throw Error('Order');
    await click('#merge-stack');
    const name=()=>q('[data-merge-field=TOT_POP]').value;
    if(!q('#stack45-overwrite:checked:enabled')||name()!=='TOT_POP'||q('#merge-include').length!==3)throw Error('Stack');
    await click('#stack45-overwrite');if(name()!=='TOT_POP_1')throw Error('Stack rename');
    await click('#merge-columns');
    if(!q('#merge-key:checked')||!q('#stack45-overwrite:disabled')||q('#merge-include').length!==3)throw Error('Merge reset');
    await click('#merge-none');
    if(!q('#tools-preview:disabled'))throw Error('Reset');
    await pick('#merge-exclude','TOT_POP');await click('#merge-add');
    await click('#tools-preview');
    await wait(()=>q('[data-merge-summary]')&&q('#tools-apply:enabled'));
    return {keys,label:q('#merge-key').parentElement.textContent,summary:q('[data-merge-summary]').innerText};
  },'merge224');
  if(choices.label!==(menu?'按键值合并':'Merge by key values'))throw Error(JSON.stringify(choices));
  if(capture)await capture('table');
  const merge=params=>call('geoda_table_merge',{epoch,...params});
  const listing=await merge({});
  if(!listing.tables.find(t=>t.name==='overlay'&&t.spatial&&t.rows===77))throw Error('Catalog');
  const spec={table:'overlay',fields:['TOT_POP'],targets:['TOT_POP_1']};
  const keys={mode:'key',currentKey:'area_num_1',importKey:'GEOID'};
  for(const patch of [{targets:['TOT_POP']},{importKey:'year224'},{mode:'order'},{targets:['A','B']},{overwrite:true}]){
    let rejected=false;
    try{await merge({...spec,...keys,...patch})}catch{rejected=true}
    if(!rejected)throw Error('Accepted '+JSON.stringify(patch));
  }
  const sample=await merge({...spec,...keys});
  const order=await merge({...spec,mode:'order'});
  const expect=new Map(source.rows.map(({key,values},i)=>[key,[values[0]+1000,1077-i,values[1]]]));
  for(const [i,out] of [sample,order].entries())
    if(out.matched!==77||out.applied||out.sample.length!==10||out.sample.some(r=>r.values[0]!==expect.get(r.keys[0])[i]))throw Error(JSON.stringify(out));
  const append=await merge({...spec,mode:'order',stackName:'Append224'});
  const stack=await merge({...spec,...keys,targets:['TOT_POP'],overwrite:true,stackName:'Stack224'});
  if(append.total!==154||append.appended!==77||stack.total!==77||stack.matched!==77)throw Error('Stack counts');
  const applied=await merge({...spec,...keys,apply:true});
  const rows=(await call('geoda_table_read',{epoch:applied.epoch,fields:['TOT_POP_1','TOT_POP'],limit:100})).rows;
  if(rows.length!==77||rows.some(r=>r.values[0]!==expect.get(r.key)[0]||r.values[1]!==expect.get(r.key)[2]))throw Error('Merge fields');
  return {choices,rows:rows.length,appended:append.appended,matched:stack.matched};
}
module.exports={tableMerge};
