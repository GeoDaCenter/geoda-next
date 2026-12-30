async function rateCo({call,drive,toolbar,menu,capture}){
  const epoch=await require('./classic-menus.cjs').sample(toolbar,call,'Oaxaca');
  if(menu)await toolbar(()=>localStorage.setItem('geoda-next.language','zh'));
  const state=async()=>(await call('geoda_workspace_state',{})).windows;
  const {view}=await call('geoda_view_open',{epoch,kind:'rate',fields:['pepov_10','ppov_10']});
  const act=step=>drive('study',async step=>{
    const root=document.querySelector('[data-study=rate]'),q=s=>root.querySelector(s);
    const wait=async f=>{
      for(let i=0;i<340;i++){if(f())return;await new Promise(r=>setTimeout(r,25))}
      throw Error(String(f)+' '+root.innerText.slice(0,510));
    };
    const click=async s=>{await wait(()=>q(s)?.matches(':enabled'));q(s).click();await new Promise(requestAnimationFrame)};
    if(step.endsWith(':apply')){
      await click('[data-co-ok]');
      await wait(()=>!q('[data-co-dialog]'));
      return;
    }
    q('[data-rate-map]').dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,cancelable:true}));
    await wait(()=>q('[data-rate-types]'));
    q('[data-rate-types] summary').click();
    await click('[data-rate-change=colocation]');
    await wait(()=>q('[data-co-dialog][open] [data-candidate]'));
    const pick=f=>click('[data-co-dialog] [data-candidate][value="'+f+'"]');
    if(!q('[data-co-ok]:disabled')||q('#co-scheme').options.length!==18||q('#co-scheme').value!=='unique'||
       q('[data-co-dialog] [value=pepov_10]'))throw Error('Wrong defaults');
    if(step.endsWith(':cancel')){
      await pick('District');await pick('Region');
      await wait(()=>q('[data-co-dialog] [role=alert]'));
      if(!q('[data-co-ok]:disabled'))throw Error('Empty draft accepted');
      await click('[data-co-close]');
      return;
    }
    await pick('PM18U00');await pick('PF18U00');
    await wait(()=>q('[data-co-code="477"]:checked'));
    await click('[data-co-code="153"]');
    await wait(()=>q('[data-co-code="477"]:disabled'));
    const swatch=q('.co-row:last-child input[type=color]');
    Object.getOwnPropertyDescriptor(Object.getPrototypeOf(swatch),'value').set.call(swatch,'#198573');
    swatch.dispatchEvent(new Event('input',{bubbles:true}));
    await wait(()=>q('.co-row:last-child input[type=color]').value==='#198573');
    await click('[data-co-dialog] .vp-switch button:last-child');
    const dialog=q('[data-co-dialog]').getBoundingClientRect();
    for(const id of ['[data-co-ok]','[data-co-close]']){
      const button=q(id).getBoundingClientRect();
      if(button.bottom>dialog.bottom||button.right>dialog.right||!button.height)throw Error('Clipped '+id);
    }
    return q('#co-title').textContent;
  },'rateCo395:'+step);
  await act('cancel');
  if((await state()).some(w=>w.kind==='colocation'))throw Error('Cancel');
  const title=await act('choose');
  if(title!==(menu?'共址设置':'Co-location Settings'))throw Error(title);
  if(capture)await capture('co','[data-co-dialog]');
  await act('apply');
  let co;
  for(let i=0;i<320&&!co;i++){
    co=(await state()).find(w=>w.kind==='colocation'&&w.ready);
    if(!co)await new Promise(r=>setTimeout(r,26));
  }
  const original=(await state()).find(w=>w.id===view.id);
  if(!co||co.fields.join()!=='PM18U00,PF18U00'||co.options.excludeCodes.join()!=='153'||!original?.ready||
     original.summary.legend.map(v=>v.count).join()!=='142,143,143,142')throw Error('Unexpected window or lost rate');
  const {matches,legend}=co.summary;
  if(matches.map(v=>v.code).join()!=='153,477'||matches.some(v=>v.count!==1)||
     legend.find(v=>v.key==='Others').count!==569||legend.find(v=>v.key==='477').color!=='#198573')
    throw Error(JSON.stringify(co.summary));
  const api=(await call('geoda_view_open',{epoch,kind:'colocation',fields:co.fields,excludeCodes:[153],
    coOrder:co.options.coOrder,coColors:co.options.coColors})).view;
  if(JSON.stringify(api.summary.legend)!==JSON.stringify(legend))throw Error('Tool legend mismatch');
  const saved=await call('geoda_colocation_save',{epoch,id:co.id,field:'MATCH395'});
  let kept=0;
  for(let offset=0;offset<570;offset+=100){
    const {rows}=await call('geoda_table_read',{epoch:saved.epoch,fields:[...co.fields,'MATCH395'],offset,limit:100});
    for(const {values:[a,b,v]} of rows){
      const hit=a===b&&a===477;
      if(v!==(hit?477:co.summary.othersCode))throw Error('Wrong output');
      if(hit)kept++;
    }
  }
  if(saved.rows!==570||kept!==1)throw Error('Incorrect coverage');
  return {title,matches,kept,rows:saved.rows};
}
module.exports={rateCo};
