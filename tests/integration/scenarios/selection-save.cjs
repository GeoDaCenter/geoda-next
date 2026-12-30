async function selectionSave({call,toolbar,drive,menu,capture}){
  const epoch=await require('./classic-menus.cjs').sample(toolbar,call,'Ceara');
  if(menu)await toolbar(()=>localStorage.setItem('geoda-next.language','zh'));
  const state=()=>call('geoda_workspace_state',{});
  const fields=['inc_zik_1q','inc_zik_2q'];
  await call('geoda_time_group',{epoch,fields,labels:['Q1','Q2'],name:'Zika'});
  const read=async(epoch,more=[])=>(await call('geoda_table_read',{epoch,fields:[...fields,...more],limit:200})).rows;
  const original=await read(epoch);
  await call('geoda_table_show',{epoch});
  const result=await drive('table',async()=>{
    const q=id=>document.querySelector('#selection-'+id);
    const wait=async f=>{
      for(let i=0;i<420;i++){if(f())return;await new Promise(r=>setTimeout(r,25))}
      throw Error(String(f)+' '+q('tool')?.innerText);
    };
    const ready=()=>q('tool')?.dataset.ready==='true';
    const set=async(id,v)=>{
      const el=q(id);
      Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el),'value').set.call(el,v);
      el.dispatchEvent(new Event(el.tagName==='SELECT'?'change':'input',{bubbles:true}));
      await wait(()=>q(id).value===v&&ready());
    };
    await wait(()=>q('toggle'));q('toggle').click();await wait(ready);
    if(!q('apply').disabled||q('target').value||!q('target-time').disabled||q('yes').value!=='1'||q('no').value!=='0')
      throw Error('Initial assignment');
    await set('variable','inc_zik_1q');await set('variable-time','inc_zik_2q');
    await set('target','inc_zik_1q');
    if(q('variable-time').selectedIndex!==1||q('target-time').selectedIndex!==0)throw Error('Periods linked');
    q('range').click();await wait(()=>ready()&&q('history'));
    q('add').click();await wait(()=>q('field'));
    if(q('field').value!=='SELECT'||q('kind').value!=='integer'||!q('digits').disabled||q('target').value)
      throw Error('New variable');
    if(Array.from(q('before').options).some(o=>/^(__geoda_ids?|geometry)$/i.test(o.value)))throw Error('Internal columns');
    await set('field','Mark215');
    q('apply').scrollIntoView({block:'nearest'});
    if(q('tool').querySelector('form').scrollWidth>q('tool').querySelector('form').clientWidth+1)throw Error('Overflow');
    return q('add').textContent;
  },'selectionSave215');
  if(result!==(menu?'添加变量…':'Add Variable…'))throw Error(result);
  if(capture)await capture('table');
  const selected=original.filter(r=>r.values[1]!=null&&r.values[1]>=0&&r.values[1]<=1).map(r=>r.key);
  if(!selected.length||selected.length===184||JSON.stringify((await state()).selectedKeys)!==JSON.stringify(selected))throw Error('Q2 selection');
  await drive('table',async()=>{
    document.querySelector('#selection-apply').click();
    for(let i=0;i<450;i++){
      if(document.querySelector('[data-column="Mark215"]'))return;
      await new Promise(r=>setTimeout(r,24));
    }
    throw Error(document.querySelector('#selection-tool')?.innerText||'New column');
  },'selectionSave215');
  const next=await state();
  if(next.columns[0]!=='Mark215')throw Error('Insert position');
  const assigned=await read(next.epoch,['Mark215']);
  if(assigned.some((r,i)=>r.values[2]!==Number(selected.includes(r.key))||original[i].values.some((v,j)=>v!==r.values[j])))throw Error('Indicator');
  const save=args=>call('geoda_selection_save',{epoch:next.epoch,revision:next.revision,field:'Mark215',...args});
  for(const opts of [{selected:'1'},{selected:'2',confirm:'wrong'},{field:'New',revision:'987',selected:'1'},{field:'New',selected:'1.5'}]){
    let rejected=false;
    try{await save(opts)}catch{rejected=true}
    if(!rejected||(await state()).epoch!==next.epoch)throw Error('Invalid edit');
  }
  const edit=await save({confirm:'Mark215',selected:''});
  if(edit.written!==selected.length||(await read(edit.epoch,['Mark215'])).some(r=>r.values[2]!== (selected.includes(r.key)?null:0)))throw Error('Missing and retained');
  const add=await call('geoda_selection_save',{epoch:edit.epoch,revision:edit.revision,field:'Rate215',kind:'number',digits:2,
    before:'Mark215',selected:'1.25',unselected:'-2'});
  if(add.index!==0||(await read(add.epoch,['Rate215'])).some(r=>r.values[2]!== (selected.includes(r.key)?1.25:-2)))throw Error('Real');
  const periodUpdate=await call('geoda_selection_save',{epoch:add.epoch,revision:add.revision,field:fields[0],confirm:fields[0],selected:'-1'});
  const final=await read(periodUpdate.epoch);
  if(final.some((r,i)=>r.values[1]!==original[i].values[1]||r.values[0]!== (selected.includes(r.key)?-1:original[i].values[0])))
    throw Error('Period changed');
  return {result,selected:selected.length,edit,add,q1:periodUpdate};
}
module.exports={selectionSave};
