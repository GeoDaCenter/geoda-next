async function scatterScale({call,toolbar,drive,menu,capture}){
  const epoch=await require('./classic-menus.cjs').sample(toolbar,call,'ChicagoCCA');
  if(menu)await toolbar(()=>localStorage.setItem('geoda-next.language','zh'));
  const state=()=>call('geoda_workspace_state',{});
  const {view}=await call('geoda_view_open',{epoch,kind:'SCATTER',fields:['UND5','A5_19']});
  const {id,summary,options}=view;
  const {x,y}=summary.axes;
  if(options.axisFixed||options.displayFixed||options.axisDigits!==2||
      x.ticks.join()!=='-700,900,2500,4100,5700,7300'||y.ticks.join()!=='-2000,2000,6000,10000,14000,18000')throw Error(JSON.stringify([options,x,y]));
  if(capture)await capture('original','.s19 [data-regime=All]');
  const stats=await drive('study',async()=>{
    const root=document.querySelector('.s19'),q=s=>root.querySelector(s);
    const wait=async f=>{
      for(let i=0;i<300;i++){if(f())return;await new Promise(r=>setTimeout(r,22))}
      throw Error(String(f)+' '+root.innerText.slice(-300));
    };
    const values=()=>Array.from(q('[data-regime=All]').cells,el=>el.textContent).slice(1);
    await wait(()=>q('[data-regime=All]')?.cells[1].textContent==='77');
    const first=values();
    if(first.slice(0,9).join()!=='77,0.771,957.867,380.036,2.520,0.014,2.266,0.143,15.902')throw Error(first.join());
    q('canvas').dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,button:2,cancelable:true}));
    await wait(()=>q('.lisa-actions:not([hidden])'));
    q('[data-submenu=Data]').click();await wait(()=>q('[data-back]'));
    q('[data-standardize=true]').click();
    document.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true}));
    await wait(()=>q('[data-regime=All]')?.cells[7].textContent==='0.878');
    return {first,z:values()};
  },'scatterScale363');
  const standardized=(await state()).windows.find(w=>w.id===id);
  const axes=standardized.summary.axes;
  for(const scale of [axes.x,axes.y])if(scale.labels.join()!=='-2,-0.90,0.20,1.30,2.40,3.50')throw Error(JSON.stringify(scale));
  if(capture)await capture('standard','.s19 [data-regime=All]');
  const update=async o=>(await call('geoda_view_update',{epoch,id,...o})).view;
  const smooth=await update({lowess:true,fixed:false});
  if(JSON.stringify(smooth.summary.axes)!==JSON.stringify(axes))throw Error('LOWESS changed scale');
  const padded=await update({axisFixed:true,axisDigits:3});
  if(padded.summary.axes.x.labels[0]!=='-2.000')throw Error('Precision');
  return {original:summary.axes,axes,stats};
}
module.exports={scatterScale};
