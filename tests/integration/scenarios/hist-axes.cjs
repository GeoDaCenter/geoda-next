async function histAxes({call,toolbar,drive,menu,capture}){
  const epoch=await require('./classic-menus.cjs').sample(toolbar,call,'ChicagoCCA');
  if(menu)await toolbar(()=>localStorage.setItem('geoda-next.language','zh'));
  const state=()=>call('geoda_workspace_state',{});
  const {view}=await call('geoda_view_open',{epoch,kind:'HISTOGRAM',fields:['UND5'],intervals:7,showStats:true});
  const {id,summary,options}=view;
  if(options.axisFixed||options.displayFixed||summary.axes.ticks.join()!=='0,5,10,15,20,25'||
    summary.axes.labels.join()!=='35,990.4,1945.9,2901.3,3856.7,4812.1,5767.6,6723'||
    summary.bins.map(b=>b.count).join()!=='14,27,14,13,2,5,2')throw Error(JSON.stringify([options,summary.axes]));
  const hit=await call('geoda_class_select',{epoch,id,categories:[5],revision:(await state()).revision,mode:'click'});
  if(hit.selectedCount!==2)throw Error('fifth bin');
  const labels=await drive('study',async()=>{
    const root=document.querySelector('.d19'),q=s=>root.querySelector(s);
    const wait=async f=>{
      for(let i=0;i<300;i++){if(f())return;await new Promise(r=>setTimeout(r,22))}
      throw Error(String(f)+' '+root.innerText.slice(-300));
    };
    const precision=async(type,n)=>{
      q('canvas').dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,button:2,cancelable:true}));
      await wait(()=>q('.lisa-actions:not([hidden])'));
      q('[data-submenu=View]').click();await wait(()=>q('[data-back]'));
      q('[data-precision='+type+']').click();
      await wait(()=>q('.plot-settings [name=digits]'));
      if(q('[name=fixedPoint]').checked||Number(q('[name=digits]').value)!==n)throw Error('Dialog defaults');
      q('[name=fixedPoint]').click();
      q('.plot-settings button[type=submit]').click();
      await wait(()=>!q('.plot-settings'));
    };
    const first=()=>q('[data-bin-column="1"]').textContent;
    await wait(()=>q('[data-bin-column="5"][data-active="2"]'));
    if(first()!=='35')throw Error(first());
    await precision('axes',1);
    if(first()!=='35')throw Error('Axis precision changed statistics');
    await precision('display',3);
    await wait(()=>first()==='35.000');
    return first();
  },'histAxes361');
  if(capture)await capture('axes','.d19 [data-bin-column="5"][data-active="2"]');
  const after=(await state()).windows.find(w=>w.id===id);
  if(!after.options.displayFixed||after.summary.axes.labels.at(-1)!=='6723.0')throw Error('Precision');
  const {view:plain}=await call('geoda_view_update',{epoch,id,showAxes:false,displayFixed:false,markColor:'#116699',multicolor:false});
  if(plain.summary.axes||plain.summary.bins.some(b=>b.color!=='#116699'))throw Error('Axes or bar color');
  if(capture)await capture('singleColor','.d19 [data-bin-column="5"][data-active="2"]');
  return {labels,axis:after.summary.axes,selected:hit.selectedCount};
}
module.exports={histAxes};
