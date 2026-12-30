async function lisaSave({call,toolbar,drive,capture,menu}){
  let epoch=await require('./classic-menus.cjs').sample(toolbar,call,'Oaxaca');
  if(menu)await toolbar(()=>localStorage.setItem('geoda-next.language','zh'));
  const state=()=>call('geoda_workspace_state',{});
  const wait=async f=>{
    for(let i=0;i<350;i++){
      const v=await f();if(v)return v;
      await new Promise(r=>setTimeout(r,25));
    }
    throw Error(String(f));
  };
  async function open(){
    const {view}=await call('geoda_view_open',{epoch,kind:'lisa26',fields:['p_PHA10'],cluster:true,significance:true});
    return wait(async()=>(await state()).windows.find(w=>w.sourceId===view.id&&w.role==='significance'&&w.ready));
  }
  const child=await open(),expected=[];
  for(let page=0;page<6;page++)expected.push(...(await call('geoda_lisa_map',{epoch,id:child.sourceId,output:'rows',map:'cluster',page})).rows);
  if(expected.length!==570)throw Error('Missing rows');
  const title=await drive('study',async()=>{
    const q=s=>document.querySelector('[data-linked-lisa] '+s);
    const wait=async f=>{
      for(let i=0;i<150;i++){if(f())return;await new Promise(r=>setTimeout(r,20))}
      throw Error(String(f));
    };
    const open=async()=>{
      q('[data-lisa-trigger]').click();
      await wait(()=>q('[data-save-linked]'));
      q('[data-save-linked]').click();
      await wait(()=>q('[data-linked-save]'));
    };
    await open();
    const fields=()=>[...q('[data-linked-save]').querySelectorAll('input[type=text]')];
    if(fields().map(x=>x.value).join()!=='LISA_I,LISA_CL,LISA_P'||fields().some(x=>x.disabled))throw Error('Default save fields');
    q('[data-linked-save] button[type=button]').click();
    await wait(()=>!q('[data-linked-save]'));
    await open();
    const name=v=>{
      const el=fields()[0];
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(el,v);
      el.dispatchEvent(new Event('input',{bubbles:true}));
    };
    name('lisa_cl');
    await wait(()=>q('[data-linked-save] button[type=submit]').disabled);
    name('I290');
    await wait(()=>!q('[data-linked-save] button[type=submit]').disabled);
    const boxes=q('[data-linked-save]').querySelectorAll('[type=checkbox]');
    boxes[1].click();
    await wait(()=>fields()[1].disabled);
    return q('[data-linked-save] h3').textContent;
  },'lisaSave290');
  if(title!==(menu?'保存 LISA 结果':'Save Results: LISA'))throw Error(title);
  if(capture)await capture('save','[data-linked-lisa]');
  await drive('study',()=>document.querySelector('[data-linked-save] button[type=submit]').click(),'lisaSave290');
  const changed=await wait(async()=>{const s=await state().catch(e=>{if(!/busy|StaleEpoch/i.test(e.message))throw e});
    return s?.columns.includes('I290')&&s});
  if(changed.columns.includes('LISA_CL')||!changed.columns.includes('LISA_P'))throw Error('Wrong outputs');
  epoch=changed.epoch;
  const {id}=await open();
  const save=clusterField=>call('geoda_lisa_save',{epoch,id,clusterField});
  if(await save('i290').then(()=>true,()=>false))throw Error('duplicate field');
  const result=await save('CL290');
  for(let offset=0;offset<570;offset+=100){
    const {rows}=await call('geoda_table_read',{epoch:result.epoch,fields:['I290','LISA_P','CL290'],offset,limit:100});
    if(rows.length!==Math.min(100,570-offset)||rows.some(({key,values:[i,p,c]},j)=>{
      const v=expected[offset+j];return v.key!==key||v.category!==c||Math.abs(v.local-i)>1e-12||Math.abs(v.p-p)>1e-12;
    }))throw Error('Saved row values '+offset);
  }
  return {title,rows:expected.length,fields:['I290','LISA_P',...result.fields]};
}
module.exports={lisaSave};
