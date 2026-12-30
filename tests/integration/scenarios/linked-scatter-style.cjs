async function linkedScatterStyle({call,toolbar,menu,drive,save,reopen,capture}){
  let epoch=await require('./classic-menus.cjs').sample(toolbar,call,'ChicagoCCA');
  if(menu)await toolbar(()=>localStorage.setItem('geoda-next.language','zh'));
  const state=()=>call('geoda_workspace_state',{});
  const wait=async f=>{
    for(let i=0;i<450;i++){const r=await f();if(r)return r;await new Promise(r=>setTimeout(r,25))}
    throw Error(String(f)+' '+JSON.stringify((await state()).windows.map(w=>[w.id,w.role,w.ready])));
  };
  const child=async()=>(await state()).windows.find(w=>w.role==='localScatter'&&w.ready);
  await call('geoda_weights',{epoch,action:'create',kind:'rook',name:'Rook512'});
  const {view}=await call('geoda_view_open',{epoch,kind:'lisa26',fields:['TOT_POP'],weights:'Rook512',
    scatter:true,cluster:true,significance:false,permutations:99,seed:512});
  const original=await wait(child),id=original.id;
  const edit=patch=>call('geoda_view_update',{epoch,id,...patch});
  for(const patch of [{weights:'Rook512'},{fields:['TOT_POP']},{seed:11},{permutations:499}])
    if(await edit(patch).then(()=>true,()=>false))throw Error('Changed source from plot');
  const style={lowess:true,linear:false,span:.31,iterations:3,delta:.04,digits:5,axisDigits:4,
    point:'#267845',line:'#641564',background:'#eeeadd',shape:'circle'};
  const {view:changed}=await edit(style);
  if(changed.id!==id||changed.version!==original.version+1||changed.summary.i!==original.summary.i)throw Error('Plot update');
  const controls=step=>drive('study',async step=>{
    const q=s=>document.querySelector('.mor-root '+s);
    const wait=async f=>{for(let i=0;i<250;i++){if(f())return;await new Promise(r=>setTimeout(r,20))}throw Error(String(f))};
    await wait(()=>q('canvas'));
    q('canvas').dispatchEvent(new MouseEvent('contextmenu',{button:2,bubbles:true,cancelable:true}));
    await wait(()=>q('[data-submenu=View]')?.offsetWidth);
    q('[data-submenu=View]').click();
    await wait(()=>q('#moran23-origin')?.offsetWidth);
    if(step.endsWith(':edit'))q('#moran23-origin').click();
    return [q('#moran23-origin').checked,q('#moran23-origin').closest('label').textContent];
  },'linkedScatterStyle512:'+step);
  await controls('edit');
  await wait(async()=>(await child())?.options.origin===false);
  if(capture)await capture('moran','.mor-root canvas');
  const before=(await state()).windows.find(w=>w.id===view.id);
  if(before.version!==view.version||before.options.permutations!==99||before.options.seed!==512)throw Error('Parent changed');
  await save(wait);
  await toolbar(()=>{document.querySelector('[data-tool=CLOSE]').click();document.querySelector('.close-workspace [value=close]').click()});
  await wait(()=>toolbar(()=>!!document.querySelector('[data-tool=OPEN]:enabled')));
  await reopen();
  await wait(()=>toolbar(()=>!!document.querySelector('[data-tool=TABLE]:enabled')));
  const restored=await wait(child);
  epoch=(await state()).epoch;
  const [origin,label]=await controls('read');
  if(origin||restored.id===id||restored.summary.i!==original.summary.i||restored.options.weights!=='Rook512'||
     Object.entries({...style,origin:false}).some(([key,value])=>restored.options[key]!==value))
    throw Error(JSON.stringify(restored.options));
  const {rows}=await call('geoda_moran_results',{epoch,id:restored.id});
  if(rows.length!==77||(await state()).windows.filter(w=>w.kind==='moran').length)throw Error('Extra plot or missing rows');
  return {label,rows:rows.length,i:restored.summary.i,options:restored.options};
}
module.exports={linkedScatterStyle};
