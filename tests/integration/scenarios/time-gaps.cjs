async function timeGaps({menu,toolbar,call,drive,capture}){
  const epoch=await require('./classic-menus.cjs').sample(toolbar,call,'Oaxaca');
  const labels=['2000','2010','2020'],fields=labels.map(y=>'p_CAR'+y.slice(2));
  await call('geoda_time_group',{epoch,name:'p_CAR',labels,fields});
  if(menu){
    await toolbar(()=>localStorage.setItem('geoda-next.language','zh'));
    menu('Time','timeEditor');
  }else{
    await toolbar(()=>document.querySelector('[data-menu=Time]').click());
    await toolbar(()=>document.querySelector('[data-command=timeEditor]').click());
  }
  const result=await drive('study',async()=>{
    const q=s=>document.querySelector('[data-study=timeEditor] '+s);
    const wait=async f=>{
      for(let i=0;i<290;i++){if(f())return;await new Promise(r=>setTimeout(r,20))}
      throw Error(String(f)+' '+q('[role=alert]')?.textContent+' '+slots());
    };
    const slots=()=>Array.from(document.querySelectorAll('[data-study=timeEditor] [data-slot]'),e=>e.dataset.slot).join();
    const add=async(...fields)=>{
      const sel=q('select[multiple]');
      for(const o of sel.options)o.selected=fields.includes(o.value);
      sel.dispatchEvent(new Event('change',{bubbles:true}));
      await wait(()=>q('.t20-columns>div:first-of-type button:enabled'));
      q('.t20-columns>div:first-of-type button').click();
    };
    const change=el=>el.dispatchEvent(new Event('change',{bubbles:true}));
    await wait(()=>q('[data-time-row="2"]'));
    await add('ppov_10','ppov_20');
    await wait(()=>slots()==='ppov_10,ppov_20,');
    q('#time-down').click();await wait(()=>slots()==='ppov_10,,ppov_20');
    if(!q('#time-create').disabled||q('[data-time-row="2"] input').value!=='2020')throw Error('Shifted time');
    q('[data-time-row="1"] button').click();await wait(()=>q('[data-time-row="1"][aria-selected=true]'));
    await add('ppovch');await wait(()=>slots()==='ppov_10,ppovch,ppov_20'&&q('#time-create:enabled'));
    q('.t20-columns>div:first-of-type button:last-child').click();await wait(()=>slots()==='ppov_10,,ppov_20');
    q('#time-discard').click();await wait(()=>q('[data-included="0"]'));
    const right=q('select[size="7"]');right.value='p_CAR';change(right);
    await wait(()=>q('#time-ungroup:enabled'));q('#time-ungroup').click();
    await wait(()=>slots()==='p_CAR00,p_CAR10,p_CAR20'&&q('#time-create:enabled')&&!right.options.length);
    q('#time-menu').click();await wait(()=>q('#time-add'));q('#time-add').click();
    await wait(()=>q('[data-time-row="3"] input')?.value==='time 0');
    if(!q('#time-create').disabled)throw Error('Incomplete group accepted');
    q('[data-time-row="3"]').dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,cancelable:true}));
    await wait(()=>q('#time-remove'));q('#time-remove').click();
    await wait(()=>q('#time-create:enabled'));q('#time-up').click();
    await wait(()=>slots()==='p_CAR00,p_CAR20,p_CAR10');
    q('#time-create').click();await wait(()=>right.options.length===1&&q('#time-menu:enabled'));
    return q('[data-included]').innerText;
  },'timeGaps325');
  if(capture)await capture('group','[data-study=timeEditor] #time-ungroup');
  const state=(await call('geoda_workspace_state',{})).time;
  if(state.labels.join()!==labels.join()||state.groups[0].fields.join()!=='p_CAR00,p_CAR20,p_CAR10')throw Error('Group order');
  const restored=await call('geoda_time_group',{epoch,labels,fields,name:'p_CAR',replace:true});
  if(restored.time.groups[0].fields.join()!==fields.join())throw Error('Restore order');
  return {result,state};
}
module.exports={timeGaps};
