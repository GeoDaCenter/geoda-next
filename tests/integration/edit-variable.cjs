// Shared Table exercise. Invoke on the unmodified Chicago incident data
// or the points constructed from its CSV, in original table order.
async function exerciseVariableEditor() {
  const q=s=>document.querySelector(s);
  const body=()=>q('tbody[data-epoch]');
  const wait=async(check,step)=>{
    for(let i=0;i<500;i++) {
      const alert=q('#variable-dialog [role=alert]');
      if (alert) throw Error(step+' · '+alert.textContent);
      if (check()) return;
      await new Promise(resolve=>setTimeout(resolve,20));
    }
    throw Error('Variable · '+step);
  };
  const ready=()=>body()?.closest('table').ariaBusy==='false' && body()?.rows[0];
  const field=name=>q('button[data-column="'+name+'"]')?.closest('th').dataset.fieldIndex;
  const cell=(name,i=0)=>body().rows[i]?.querySelector('td[data-cell-index="'+field(name)+'"]');
  const state=()=>[q('.grid-heading [role=status] strong').textContent,
    ...Array.from(body().rows,r=>r.dataset.key+'='+r.ariaSelected)].join(',');
  const change=(id,value)=>{
    const el=q('#variable-'+id);
    Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el),'value').set.call(el,value);
    el.dispatchEvent(new Event(el.tagName==='SELECT'?'change':'input',{bubbles:true}));
  };
  async function menu(action,name) {
    cell(name).dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,cancelable:true,clientX:50,clientY:60}));
    await wait(()=>q('#selection-menu-'+action),'context menu '+action);
    q('#selection-menu-'+action).click();
    await wait(()=>q('#variable-dialog[open]'),action);
    if(action!=='addVariable' && q('#variable-field').value!==field(name))
      throw Error('Variable context of '+name);
  }
  async function commit(step) {
    const epoch=body().dataset.epoch;
    await wait(()=>!q('#variable-apply')?.disabled,step+' enabled');
    q('#variable-apply').click();
    await wait(()=>!q('#variable-dialog') && ready() && body().dataset.epoch!==epoch,step);
    if(state()!==initial) throw Error(step+' changed row IDs or selection');
  }
  await wait(ready,'table loaded');
  const initial=state();
  if(body().rows[0].dataset.key!=='12243012' || cell('Date').textContent!=='12/11/2020 11:45:00 PM')
    throw Error('Expected unmodified Chicago Carjackings');
  await menu('properties','Date');
  change('type','datetime');
  await wait(()=>q('#variable-pattern')?.value===''&&q('.variable-preview[data-invalid="0"]'),'automatic date recognition');
  await commit('date conversion');
  const date=cell('Date').textContent;
  if(date!=='2020-12-11 23:45:00') throw Error('Date conversion '+date);
  await menu('format','Longitude');
  change('digits','4');
  change('style','dot');
  await wait(()=>q('#variable-example')?.textContent==='-87,6482','precision preview');
  await commit('display decimals');
  const longitude=cell('Longitude').textContent;
  if(longitude!=='-87,6482' || cell('Longitude').title!=='-87.648174955')
    throw Error('Display decimals or underlying precision');
  await menu('addVariable','Date');
  change('name','Temporary');
  await commit('new column');
  if(cell('Temporary').title!=='0') throw Error('Initial values');
  await menu('rename','Temporary');
  change('name','Temp');
  await commit('rename');
  if(field('Temporary')!=null || !cell('Temp')) throw Error('Column rename');
  cell('Temp',1).dispatchEvent(new MouseEvent('dblclick',{bubbles:true,cancelable:true}));
  await wait(()=>q('td input[data-edit-cell]'),'inline cell editor');
  const editor=q('td input[data-edit-cell]');
  if(!editor.closest('tr').isSameNode(body().rows[1]))throw Error('Wrong row for inline editing');
  const beforeEdit=body().dataset.epoch;
  editor.value='12.25';
  editor.dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',bubbles:true}));
  await wait(()=>!q('[data-edit-cell]')&&ready()&&body().dataset.epoch!==beforeEdit,'cell edit');
  const edited=[body().rows[1].dataset.key,cell('Temp',1).title];
  if(edited.join()!=='12130750,12.25' || cell('Temp').title!=='0')
    throw Error('Edited wrong record '+edited);
  await menu('dropVariable','Temp');
  if(!q('#variable-apply').disabled) throw Error('Deletion requires a typed confirmation');
  change('confirm','Temp');
  await commit('delete');
  if(field('Temp')!=null || cell('Date').textContent!==date || cell('Longitude').textContent!==longitude)
    throw Error('Unexpected remaining fields or formats');
  return {date,longitude,edited,selected:q('.grid-heading [role=status] strong').textContent};
}
module.exports={exerciseVariableEditor};
