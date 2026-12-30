// Vol I §2.5.1, with Ceará nulls and independent row checks.
async function selectionTool({call,toolbar,drive,menu,capture}){
  const epoch=await require('./classic-menus.cjs').sample(toolbar,call,'Ceara');
  if(menu)await toolbar(()=>localStorage.setItem('geoda-next.language','zh'));
  await call('geoda_table_show',{epoch});
  const field='acu_mic_4q';
  const {rows}=await call('geoda_table_read',{epoch,fields:[field],limit:200});
  if(rows.length!==184)throw Error('Ceará rows');
  const title=await drive('table',async()=>{
    const q=id=>document.querySelector('#selection-'+id);
    const wait=async f=>{
      for(let i=0;i<500;i++){if(f())return;await new Promise(r=>setTimeout(r,25))}
      throw Error(String(f)+' '+q('tool')?.innerText);
    };
    const change=async(id,v)=>{
      const el=q(id);
      Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el),'value').set.call(el,v);
      el.dispatchEvent(new Event(el.tagName==='SELECT'?'change':'input',{bubbles:true}));
      await wait(()=>q(id).value===v&&q('tool').dataset.ready==='true');
    };
    await wait(()=>q('toggle'));
    document.querySelector('td[data-cell-index]').dispatchEvent(new MouseEvent('contextmenu',{bubbles:true}));
    await wait(()=>q('menu-tool'));
    q('menu-tool').click();
    await wait(()=>q('tool')?.dataset.ready==='true');
    if(!q('new').checked||q('variable').value||!q('range').disabled||!q('missing').disabled||!q('neighbors').disabled)
      throw Error('Initial Selection Tool state');
    await change('variable','acu_mic_4q');
    if(q('min').value!=='0'||q('max').value!=='1')throw Error('Bounds overwritten');
    const run=async(id,total,added,removed)=>{
      q(id).click();
      await wait(()=>{
        const d=JSON.parse(document.querySelector('[data-last104]')?.dataset.last104||'{}');
        return d.total===total&&d.added===added&&d.removed===removed&&q('tool').dataset.ready==='true';
      });
    };
    await run('range',93,93,0);
    q('append').click();
    await change('min','2');await change('max','2');
    await run('range',111,18,0);
    q('sub').click();
    await run('range',18,0,93);
    q('append').click();
    await run('missing',65,65,18);
    await run('invert',119,119,65);
    await run('clear',0,0,119);
    q('sub').click();
    await run('range',18,18,0);
    return q('title').textContent;
  },'selectionTool214');
  if(title!==(menu?'选择工具':'Selection Tool'))throw Error(title);
  if(capture)await capture('table');
  const state=()=>call('geoda_workspace_state',{});
  const tool=(revision,options)=>call('geoda_selection_tool',{epoch,revision,...options});
  let {revision}=await state();
  const old=revision;
  const check=async(options,filter)=>{
    const result=await tool(revision,options);
    const expected=rows.filter(r=>filter(r.values[0])).map(r=>r.key);
    if(result.selectedCount!==expected.length||JSON.stringify(result.selectedKeys)!==JSON.stringify(expected))throw Error('Rows '+options.mode);
    revision=result.revision;
  };
  await check({mode:'sub',field,min:1.5,max:46},v=>v===2);
  await check({mode:'missing',field},v=>v==null);
  await check({mode:'append',field,min:0,max:1},v=>v==null||v<=1);
  await check({mode:'invert'},v=>v>1);
  await check({mode:'clear'},()=>false);
  await check({mode:'new',field,min:46,max:46},v=>v===46);
  for(const [base,opts] of [[old,{mode:'clear'}],[revision,{mode:'missing',field:'mun_name'}],
    [revision,{mode:'clear',field}],[revision,{mode:'new',field,min:2,max:1}],[revision,{mode:'neighbors'}]]){
    let rejected=false;
    try{await tool(base,opts)}catch{rejected=true}
    if(!rejected||(await state()).revision!==revision)throw Error('Unsafe filter '+opts.mode);
  }
  await call('geoda_weights',{epoch,action:'create',kind:'knn',k:3,name:'Ceara3'});
  const expanded=await tool(revision,{mode:'neighbors',weights:'Ceara3'});
  if(expanded.total!==4||expanded.kept!==1)throw Error('Neighbors '+expanded.total);
  return {title,rows:rows.length,expanded};
}
module.exports={selectionTool};
