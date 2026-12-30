// GeoDa I §2.4.1.3. Exercise both Table menu and cell context menu.
async function driveColumnDeletion(step) {
  const q=s=>document.querySelector(s);
  const body=()=>q('tbody[data-epoch]'), tick=()=>new Promise(r=>setTimeout(r,20));
  async function wait(ok) {
    for(let i=0;i<550;i++){
      if(ok())return;
      await tick();
    }
    throw Error(step+' '+ok+' '+q('[role=alert]')?.innerText+' '+document.body.innerText.slice(-300));
  }
  const ready=()=>body()?.rows.length===77&&body().closest('table').ariaBusy==='false';
  const field=name=>q('button[data-column="'+name+'"]')?.closest('th').dataset.fieldIndex;
  const cell=(name,i=0)=>body().rows[i]?.querySelector('td[data-cell-index="'+field(name)+'"]');
  const fields=()=>Array.from(document.querySelectorAll('button[data-column]'),el=>el.dataset.column);
  const values=()=>Array.from(body().rows,(r,i)=>[Number(r.dataset.key),cell('community',i).title,
    Number(cell('MEDINC',i).title),Number(cell('TOT_POP',i).title)]);
  const dialog=()=>q('#variable-dialog[open]');
  async function click(s) {
    await wait(()=>q(s)&&!q(s).disabled);
    q(s).click();await tick();
  }
  async function change(id,value) {
    const el=q('#variable-'+id);
    Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el),'value').set.call(el,value);
    el.dispatchEvent(new Event(el.tagName==='SELECT'?'change':'input',{bubbles:true}));
    await tick();
  }
  async function mark(names) {
    const el=q('#variable-field');
    if(!el.multiple)throw Error('Missing multiple selection');
    const indexes=names.map(field);
    for(const o of el.options)o.selected=indexes.includes(o.value);
    el.dispatchEvent(new Event('change',{bubbles:true}));await tick();
    if(q('#variable-confirm').value||!q('#variable-apply').disabled)throw Error('Stale confirmation');
  }
  async function context(name,action) {
    cell(name).dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,cancelable:true,clientX:50,clientY:60}));
    await click('#selection-menu-'+action);
    await wait(dialog);
    if(q('#variable-field').value!==field(name))throw Error('Lost cell context');
  }
  async function commit(id='apply') {
    const epoch=body().dataset.epoch;
    await click('#variable-'+id);
    await wait(()=>!dialog()&&ready()&&body().dataset.epoch!==epoch);
    if(body().rows[0].ariaSelected!=='true')throw Error('Lost selection');
  }
  if(step==='menu'){
    await click('[data-menu=Table]');
    return click('[data-command=table-dropVariable]');
  }
  if(step==='format') {
    await wait(ready);
    body().rows[0].click();
    await wait(()=>body().rows[0].ariaSelected==='true');
    await context('TOT_POP','format');
    await change('digits','0');
    await change('style','comma');
    await commit();
    return {fields:fields(),values:values(),display:cell('TOT_POP').textContent};
  }
  if(step==='prepare'){
    await wait(dialog);
    const epoch=body().dataset.epoch;
    await mark(['MEDINC','area_num_1']);
    await change('confirm','DELETE 2');
    await click('#variable-apply');
    await wait(()=>q('#variable-dialog [role=alert]'));
    const protectedKey=q('#variable-dialog [role=alert]').textContent.includes('row identifier');
    if(!protectedKey||epoch!==body().dataset.epoch||!cell('MEDINC'))throw Error('Identifier deletion');
    await mark(['TOT_POP','MEDINC','community']);
    await change('confirm','DELETE 2');
    const countBlocked=q('#variable-apply').disabled;
    await change('confirm','DELETE 3');
    await wait(()=>!q('#variable-apply').disabled);
    return {protectedKey,countBlocked,preview:q('#variable-remove-preview strong').textContent,
      targets:q('#variable-remove-preview p').textContent};
  }
  if(step==='delete'){
    await commit();
    const kept=fields();
    await context('districtno','dropVariable');
    await wait(()=>q('#variable-restore'));
    return {kept,removed:q('#variable-restore').previousElementSibling.textContent};
  }
  if(step==='undo'){
    await commit('restore');
    return {fields:fields(),values:values(),display:cell('TOT_POP').textContent};
  }
}
async function visitDeleteColumns(h) {
  await h.load('ChicagoCCA',77);
  const before=await h.table(driveColumnDeletion,'format');
  const selected=await h.selected(1);
  if(h.menu)await h.menu();else await h.toolbar(driveColumnDeletion,'menu');
  const confirm=await h.table(driveColumnDeletion,'prepare');
  await h.capture('dropmany');
  const reduced=await h.table(driveColumnDeletion,'delete');
  const during=await h.selected(1);
  await h.capture('undrop');
  const after=await h.table(driveColumnDeletion,'undo');
  const retained=await h.selected(1);
  return {passed:true,before,selected,confirm,reduced,during,after,retained};
}
module.exports={visitDeleteColumns};
