async function bubbleScale({call,toolbar,drive,menu,capture}){
  const epoch=await require('./classic-menus.cjs').sample(toolbar,call,'ChicagoCCA');
  if(menu)await toolbar(()=>localStorage.setItem('geoda-next.language','zh'));
  const state=()=>call('geoda_workspace_state',{});
  const fields=['UND5','A5_19','A65_74'];
  const {view}=await call('geoda_view_open',{epoch,kind:'bubble',fields,colorField:'A75_84',theme:'stddev'});
  const {id,summary,options}=view;
  const {x,y}=summary.axes;
  if(options.axisFixed||options.axisDigits!==2||summary.counts.at(-1)!==3||
      x.ticks.join()!=='-700,900,2500,4100,5700,7300'||y.ticks.join()!=='-2000,2000,6000,10000,14000,18000')throw Error(JSON.stringify([options,x,y,summary.counts]));
  if(capture)await capture('original','.m20 [data-multi-class="5"]');
  await drive('study',async()=>{
    const root=document.querySelector('.m20'),q=s=>root.querySelector(s);
    const wait=async f=>{
      for(let i=0;i<300;i++){if(f())return;await new Promise(r=>setTimeout(r,22))}
      throw Error(String(f)+' '+root.innerText.slice(-300));
    };
    q('canvas').dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,button:2,cancelable:true}));
    await wait(()=>q('.lisa-actions:not([hidden])'));
    q('[data-submenu=View]').click();await wait(()=>q('[data-back]'));
    q('[data-standardize=true]').click();
    await wait(()=>q('[data-standardize=true]').getAttribute('aria-pressed')==='true');
    document.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true}));
  },'bubbleScale364');
  const standardized=(await state()).windows.find(w=>w.id===id);
  const axes=standardized.summary.axes;
  for(const scale of [axes.x,axes.y])if(scale.labels.join()!=='-2,-0.90,0.20,1.30,2.40,3.50')throw Error(JSON.stringify(scale));
  if(capture)await capture('standard','.m20 [data-multi-class="5"]');
  const png=async()=> (await call('geoda_plot_image',{epoch,id,part:'plot'})).base64;
  const original=await png();
  const update=async o=>(await call('geoda_view_update',{epoch,id,...o})).view;
  const noOrigin=await update({origin:false});
  if(original===await png()||noOrigin.summary.counts.join()!==summary.counts.join())throw Error('Origin overlay');
  const small=await update({axisFixed:true,axisDigits:3,scale:.25});
  if(small.summary.axes.x.labels[0]!=='-2.000')throw Error('Precision');
  return {original:summary.axes,axes,counts:summary.counts};
}
module.exports={bubbleScale};
