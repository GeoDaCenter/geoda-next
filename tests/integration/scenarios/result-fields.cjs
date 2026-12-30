async function resultFields({call,toolbar,menu,drive,capture}){
  let epoch=await require('./classic-menus.cjs').sample(toolbar,call,'Oaxaca');
  if(menu)await toolbar(()=>localStorage.setItem('geoda-next.language','zh'));
  const state=()=>call('geoda_workspace_state',{});
  const wait=async f=>{
    for(let i=0;i<350;i++){
      const hit=await f();if(hit)return hit;
      await new Promise(r=>setTimeout(r,20));
    }
    throw Error(String(f));
  };
  const report={};
  for(const [kind,fields,prefix,count] of [
    ['localBi',['peduc_20','ppov_20'],'LISA',133],
    ['gearyMulti',['ppov_10','ppov_20'],'Geary',154]
  ]){
    const linked=kind==='gearyMulti';
    const {view}=await call('geoda_view_open',{epoch,kind,fields,weights:'',permutations:999,ranges:6,seed:123456789,
      threshold:.025,cluster:true,significance:linked,scatter:false});
    const target=await wait(async()=>(await state()).windows.find(w=>w.ready&&(linked?w.sourceId===view.id&&w.role==='significance':w.id===view.id)));
    const {cuts}=target.summary;
    if(cuts.join()!==[570-count,count].join())throw Error(JSON.stringify([kind,cuts]));
    const expected=[];
    for(let page=0;page<6;page++)expected.push(...(await call('geoda_lisa_map',{epoch,id:view.id,output:'rows',map:'cluster',page})).rows);
    const defaults=await drive('study',async()=>{
      const root=document.querySelector('[data-linked-lisa]')||document.querySelector('.lisa-root');
      const q=s=>root.querySelector(s);
      const wait=async f=>{for(let i=0;i<160;i++){if(f())return;await new Promise(r=>setTimeout(r,25))}throw Error(String(f))};
      const linked=root.matches('[data-linked-lisa]');
      const save=linked?'[data-save-linked]':'#lisa26-save';
      q(linked?'[data-lisa-trigger]':'#lisa26-options').click();
      await wait(()=>q(save));q(save).click();
      await wait(()=>q('.lisa-save'));
      const submit=q(linked?'[data-linked-save] button[type=submit]':'#lisa26-commit');
      const fields=[...q('.lisa-save').querySelectorAll('input[type=text]')];
      const names=fields.map(i=>i.value);
      if(fields.length!==3||fields.some(i=>i.disabled)||submit.disabled)throw Error('Initial choices');
      const enter=v=>{
        Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(fields[0],v);
        fields[0].dispatchEvent(new Event('input',{bubbles:true}));
      };
      enter(' PEDUC_20 ');await wait(()=>submit.disabled&&fields[0].getAttribute('aria-invalid')==='true');
      const error=q('.lisa-save [role=alert]').textContent;
      enter(names[1].toLowerCase());await wait(()=>fields[1].getAttribute('aria-invalid')==='true');
      q('.lisa-save input[type=checkbox]').click();await wait(()=>fields[0].disabled&&!submit.disabled);
      q('.lisa-save input[type=checkbox]').click();await wait(()=>!fields[0].disabled&&submit.disabled);
      enter(' ');await wait(()=>submit.disabled&&fields[1].getAttribute('aria-invalid')==='false');
      enter(names[0]);await wait(()=>!submit.disabled);
      return {names,error};
    },'resultFields467');
    const names=['I','CL','P'].map(k=>prefix+'_'+k);
    if(defaults.names.join()!==names.join()||!defaults.error.includes(menu?'已存在':'already exists'))throw Error(JSON.stringify(defaults));
    if(capture)await capture(kind,'.lisa-save');
    if(linked){
      await drive('study',()=>document.querySelector('[data-linked-save] button[type=button]').click(),'resultFields467');
      const save=indexField=>call('geoda_lisa_save',{epoch,id:target.id,indexField,clusterField:names[1],significanceField:names[2]});
      if(await save('PEDUC_20').then(()=>true,()=>false))throw Error('existing field');
      epoch=(await save(names[0])).epoch;
    }else{
      await drive('study',()=>document.querySelector('#lisa26-commit').click(),'resultFields467');
      epoch=await wait(async()=>{
        const s=await state().catch(e=>{if(!/busy|StaleEpoch/i.test(e.message))throw e});
        return s?.columns.includes(names[0])&&s.epoch;
      });
    }
    for(let offset=0;offset<570;offset+=100){
      const {rows}=await call('geoda_table_read',{epoch,fields:names,offset,limit:100});
      if(rows.length!==Math.min(100,570-offset)||rows.some(({key,values:[i,c,p]},j)=>{
        const v=expected[offset+j];return v.key!==key||v.category!==c||Math.abs(v.local-i)>1e-12||Math.abs(v.p-p)>1e-12;
      }))throw Error(kind+' values '+offset);
    }
    report[kind]={cuts,names,rows:expected.length};
  }
  return report;
}
module.exports={resultFields};
