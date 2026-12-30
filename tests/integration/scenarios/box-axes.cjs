async function boxAxes({call,toolbar,drive,menu,capture}){
  const epoch=await require('./classic-menus.cjs').sample(toolbar,call,'ChicagoCCA');
  if(menu)await toolbar(()=>localStorage.setItem('geoda-next.language','zh'));
  const state=()=>call('geoda_workspace_state',{});
  const {view}=await call('geoda_view_open',{epoch,kind:'box',fields:['UND5']});
  const {id,summary,options}=view;
  const ticks=summary.axes.ticks;
  if(options.axisFixed||options.displayFixed||ticks.join()!=='-1800,-100,1600,3300,5000,6700'||
      summary.lower!==-1767||summary.upper!==6049)throw Error(JSON.stringify([options,summary.axes,summary.lower,summary.upper]));
  if(capture)await capture('axes','.d19 [data-box-stat=Median]');
  const stats=await drive('study',async()=>{
    const root=document.querySelector('.d19'),q=s=>root.querySelector(s);
    const wait=async f=>{
      for(let i=0;i<300;i++){if(f())return;await new Promise(r=>setTimeout(r,22))}
      throw Error(String(f)+' '+root.innerText.slice(-300));
    };
    const values=()=>Array.from(root.querySelectorAll('[data-box-stat]'),el=>el.textContent).join();
    await wait(()=>q('[data-box-stat=Median]'));
    const first=values();
    if(first!=='35,6723,1164,1792,3118,1954,2224.1818,1481.0099')throw Error(first);
    q('canvas').dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,button:2,cancelable:true}));
    await wait(()=>q('.lisa-actions:not([hidden])'));
    q('[data-submenu=Hinge]').click();await wait(()=>q('[data-back]'));
    q('[data-hinge="3"]').click();
    await wait(()=>q('[data-hinge="3"]').getAttribute('aria-pressed')==='true');
    if(first!==values())throw Error('Hinge changed statistics');
    return first;
  },'boxAxes362');
  const after=(await state()).windows.find(w=>w.id===id);
  if(after.options.hinge!==3||after.summary.axes.ticks.join()!=='-5000,-3000,-1000,1000,3000,5000,7000')throw Error(JSON.stringify(after.summary.axes));
  const update=async o=>(await call('geoda_view_update',{epoch,id,...o})).view;
  const wide=await update({axisFixed:true,axisDigits:1});
  if(wide.summary.axes.labels.at(-1)!=='7000.0')throw Error('Axis digits');
  if(capture)await capture('wide','.d19 [data-box-stat=Median]');
  if((await update({showAxes:false})).summary.axes)throw Error('Hidden axis');
  return {ticks,stats,wide:wide.summary.axes};
}
module.exports={boxAxes};
