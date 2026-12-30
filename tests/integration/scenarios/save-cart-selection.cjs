async function saveCartSelection({call,toolbar,drive,menu,capture}){
  let epoch=await require('./classic-menus.cjs').sample(toolbar,call,'ChicagoCCA');
  if(menu)await toolbar(()=>localStorage.setItem('geoda-next.language','zh'));
  const state=()=>call('geoda_workspace_state',{});
  const wait=async f=>{
    for(let i=0;i<420;i++){const v=await f();if(v)return v;await new Promise(r=>setTimeout(r,25))}
    throw Error(String(f));
  };
  const name='Rook402';
  await call('geoda_weights',{epoch,action:'create',name,kind:'rook'});
  const {rows:[core]}=await call('geoda_weights',{epoch,action:'inspect',name,includeNeighbors:true,limit:1});
  const mask=new Set([core.key,...core.ids]);
  const {view}=await call('geoda_view_open',{epoch,kind:'cartogram',fields:['TOT_POP','2010_POP']});
  const act=step=>drive('study',async step=>{
    const empty=step.endsWith(':empty');
    const root=document.querySelector(empty?'[data-study=cartogram]':'[data-cart-outline]');
    const q=s=>root?.querySelector(s);
    const wait=async f=>{
      for(let i=0;i<350;i++){if(q('[role=alert]'))throw Error(q('[role=alert]').textContent);
        if(f())return;await new Promise(r=>setTimeout(r,24))}
      throw Error(String(f)+' '+root?.innerText.slice(-210));
    };
    if(step.endsWith(':apply')){q('#weights22-save-count').click();return}
    await wait(()=>q('svg[data-panel]'));
    q('svg[data-panel]').dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,cancelable:true,clientX:222,clientY:140}));
    await wait(()=>q('[data-cart-selection]:enabled'));
    q('[data-cart-selection]').click();
    await wait(()=>q('dialog[data-study-selection][open]'));
    const yes=q('[data-count-yes]'),no=q('[data-count-no]'),box=q('[data-include-neighbors]');
    if(q('#weights22-count-field').value!=='SELECTED'||yes.value!=='1'||no.value!=='0'||box.checked||box.disabled!==empty)throw Error('Defaults');
    const toggle=no.parentNode.querySelector('input[type=checkbox]');
    toggle.click();
    await wait(()=>no.disabled);
    if(empty){
      q('[data-study-selection] button[type=button]').click();
      await wait(()=>!q('[data-study-selection]'));
      return;
    }
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(yes,'2.5');
    yes.dispatchEvent(new Event('input',{bubbles:true}));
    box.click();
    await wait(()=>Number(q('[data-included]').dataset.included)>1&&!q('#weights22-save-count').disabled);
    return Number(q('[data-included]').dataset.included);
  },'saveCartSelection402:'+step);
  await act('empty');
  const s=await state();
  if(s.epoch!==epoch||s.selectedCount!==0)throw Error('Cancel');
  await call('geoda_selection',{epoch,revision:s.revision,keys:[core.key],mode:'replace'});
  await call('geoda_view_update',{epoch,id:view.id,linkedMap:true});
  await wait(async()=>(await state()).windows.find(w=>w.role==='outline'&&w.ready));
  const count=await act('mark');
  if(count!==mask.size)throw Error('Wrong neighborhood');
  if(capture)await capture('save','[data-study-selection][open]');
  await act('apply');
  const next=await wait(async()=>{
    try{const s=await state();return s.epoch!==epoch&&s}
    catch(e){if(!/StaleEpoch|Workspace is busy/.test(e.message))throw e}
  });
  if(next.selectedCount!==1)throw Error('Changed selection');
  epoch=next.epoch;
  const saved=await call('geoda_selection_save',{epoch,revision:next.revision,field:'MASK402',kind:'number',selected:'2.5',neighborWeights:name});
  const {rows}=await call('geoda_table_read',{epoch:saved.epoch,fields:['SELECTED','MASK402'],limit:100});
  if(rows.length!==77||rows.some(({key,values:[a,b]})=>a!==b||a!==(mask.has(key)?2.5:null)))throw Error('Assignment '+JSON.stringify(rows.slice(0,3)));
  return {count,rows:rows.length};
}
module.exports={saveCartSelection};
