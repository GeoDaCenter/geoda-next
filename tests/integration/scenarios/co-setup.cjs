async function coSetup({call,toolbar,menu,drive,capture,save,reopen}){
  const state=()=>call('geoda_workspace_state',{});
  const sample=name=>require('./classic-menus.cjs').sample(toolbar,call,name);
  let epoch=await sample('Ceara');
  if(menu)await toolbar(()=>localStorage.setItem('geoda-next.language','zh'));
  const wait=async f=>{
    for(let i=0;i<380;i++){const v=await f();if(v)return v;await new Promise(r=>setTimeout(r,25))}
    throw Error(String(f));
  };
  const close=async()=>{
    await toolbar(()=>{document.querySelector('[data-tool=CLOSE]').click();document.querySelector('.close-workspace [value=close]').click()});
    await wait(()=>toolbar(()=>!!document.querySelector('[data-tool=OPEN]:enabled')));
  };
  const open=()=>menu?menu('Map','colocation'):toolbar(async()=>{
    document.querySelector('[data-menu=Map]').click();
    await new Promise(requestAnimationFrame);
    document.querySelector('[data-command=colocation]').click();
  });
  const act=step=>drive('study',async step=>{
    const root=()=>document.querySelector('[data-study=colocation]'),q=s=>root()?.querySelector(s);
    const wait=async f=>{
      for(let i=0;i<260;i++){if(f())return;await new Promise(r=>setTimeout(r,25))}
      throw Error(String(f)+' '+root()?.innerText.slice(-380));
    };
    const click=async s=>{await wait(()=>q(s)?.matches(':enabled'));q(s).click();await new Promise(requestAnimationFrame)};
    if(step.endsWith(':close'))return click('[data-co-close]');
    if(step.endsWith(':save'))return click('[data-save-codes] [type=submit]');
    if(step.endsWith(':input')){
      await wait(()=>q('[data-co-dialog][open]'));
      if(!q('[data-co-ok]:disabled')||q('.stat-panel')||q('aside'))throw Error('Draft');
      for(const f of ['zika_d','mic_d'])await click('[data-candidate][value="'+f+'"]');
      await wait(()=>q('[data-co-code="1"]'));
      return q('#co-title').textContent;
    }
    await click('[data-co-ok]');
    await wait(()=>q('[data-co-key="1"]'));
    if(!q('aside').hidden||q('[data-co-dialog]'))throw Error('Settings still open');
    const show=async()=>{
      q('svg[data-panel]').dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,cancelable:true,clientX:165,clientY:123}));
      await click('.lisa-actions:not([hidden]) [data-co-results]');
      await wait(()=>q('[data-save-codes][open]'));
    };
    await show();
    const include='[data-save-codes] [type=checkbox]';
    if(!q(include).checked)throw Error('Missing default');
    await click(include);
    if(!q('[data-save-codes] [type=submit]').disabled||!q('[data-save-codes] input:not([type])').disabled)throw Error('Unchecked field');
    await click('[data-save-codes] [type=button]');
    await show();
    return [q('[data-save-codes] h3').textContent,q('[data-save-codes] input:not([type])').value];
  },'coSetup397:'+step);
  await open();
  await act('close');
  await wait(async()=>!(await state()).windows.some(v=>v.kind==='colocation'));
  await open();
  const title=await act('input');
  if(title!==(menu?'共址设置':'Co-location Settings'))throw Error(title);
  if(capture)await capture('setup','[data-co-dialog][open]');
  const [dialog,field]=await act('results');
  if(dialog!==(menu?'保存共址结果':'Save Results: Co-locations')||field!=='CO_I')throw Error(dialog+' '+field);
  if(capture)await capture('save','[data-save-codes][open]');
  const ready=()=>wait(async()=>(await state()).windows.find(w=>w.kind==='colocation'&&w.ready));
  const view=await ready();
  if(view.summary.legend.map(v=>v.count).join()!=='52,115,17')throw Error('Legend');
  await act('save');
  epoch=await wait(async()=>{
    try{const s=await state();return s.epoch!==epoch&&s.epoch}
    catch(e){if(!/Workspace is busy|StaleEpoch/.test(e.message))throw e}
  });
  const check=async(fields,n)=>{
    let matched=0;
    for(let offset=0;offset<n;offset+=100){
      const {rows}=await call('geoda_table_read',{epoch,fields:[...fields,field],offset,limit:100});
      if(rows.length!==Math.min(n-offset,100))throw Error('Missing rows');
      for(const {values:[a,b,v]} of rows){
        if(v!==(a==null||b==null?null:a===b?a:-1))throw Error('Code '+[a,b,v]);
        if(v!==-1&&v!=null)matched++;
      }
    }
    return matched;
  };
  const small=await check(view.fields,184);
  await close();
  epoch=await sample('Carjackings');
  const fields=['District','Ward'];
  const {view:large}=await call('geoda_view_open',{epoch,kind:'colocation',fields});
  if(large.summary.matches[0]?.count!==38)throw Error('Large legend');
  await save(wait);
  await close();
  await reopen();
  await wait(()=>toolbar(()=>!!document.querySelector('[data-tool=TABLE]:enabled')));
  const {id}=await ready();
  epoch=(await state()).epoch;
  const page=await call('geoda_analysis_rows',{epoch,id,offset:1400,limit:100});
  if(page.total!==1412||page.rows.length!==12)throw Error('Last page');
  const saved=await call('geoda_colocation_save',{epoch,id});
  if(saved.field!==field||saved.rows!==1412)throw Error('Default column');
  epoch=saved.epoch;
  const big=await check(fields,1412);
  if(small!==132||big!==38)throw Error('Output counts');
  return {title,dialog,field,small,big,page:page.rows.length};
}
module.exports={coSetup};
