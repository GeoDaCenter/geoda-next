async function cartFrame({call,toolbar,menu,drive,save,reopen,capture}){
  let epoch=await require('./classic-menus.cjs').sample(toolbar,call,'Ceara');
  if(menu)await toolbar(()=>localStorage.setItem('geoda-next.language','zh'));
  const state=()=>call('geoda_workspace_state',{});
  const wait=async f=>{
    for(let i=0;i<440;i++){const value=await f();if(value)return value;await new Promise(r=>setTimeout(r,25))}
    throw Error(String(f));
  };
  const {view}=await call('geoda_view_open',{epoch,kind:'cartogram',fields:['housing','housing'],linkedMap:true});
  const child=async()=>(await state()).windows.find(w=>w.role==='outline'&&w.options&&w.ready);
  const target=await wait(child);
  const patch=(id,changes)=>call('geoda_view_update',{epoch,id,...changes});
  const colors=['#147546','#138090','#0e7490','#ffeebb','#ff9911','#dc6532'];
  for(const invalid of [{camera:[2,1,0]},{cartColors:['#ffffff']},{fields:['housing']},{legendPosition:[.3,.3],dockLegend:true}])
    if(await patch(target.id,invalid).then(()=>true,()=>false))throw Error('Invalid layout accepted');
  await patch(target.id,{legendPosition:[.09,.12],legendWidth:187,displayDigits:4,legendBackground:'#ffeecc',
    background:'#e8f5f5',shape:'line',camera:[.4,.46,1.5],cartColors:colors});
  const inspect=step=>drive('study',async step=>{
    const q=s=>document.querySelector('[data-cart-outline] '+s);
    const wait=async f=>{for(let i=0;i<240;i++){const r=f();if(r)return r;await new Promise(r=>setTimeout(r,22))}
      throw Error(String(f)+' '+document.querySelector('[data-cart-outline]')?.innerText.slice(0,160))};
    const svg=await wait(()=>q('svg[data-panel]'));
    const legend=await wait(()=>q('.legend-dock[data-floating=true]'));
    const zoom=q('[data-cart-tool=zoomIn]');
    if(step.endsWith(':edit')){
      zoom.click();await wait(()=>zoom.getAttribute('aria-pressed')==='true');
      const {x,y,width,height}=svg.getBoundingClientRect();
      for(const type of ['pointerdown','pointerup'])svg.dispatchEvent(new PointerEvent(type,{bubbles:true,pointerId:13,
        clientX:x+width/2,clientY:y+height/2,button:0,buttons:type==='pointerdown'?1:0}));
      await wait(()=>Math.abs(svg.viewBox.baseVal.width-620/3)<.01);
    }
    return {label:zoom.title,box:svg.getAttribute('viewBox'),width:legend.getBoundingClientRect().width,
      palette:[...new Set([...svg.querySelectorAll('path[data-slot]')].map(p=>p.getAttribute('fill')))].sort()};
  },'cartFrame513:'+step);
  const initial=await inspect('edit');
  const live=await wait(async()=>{const w=await child();return w?.options.camera[2]===3&&w});
  if(live.sourceId!==view.id||initial.palette.join()!==colors.slice().sort().join()||
    live.options.legendWidth!==187||live.options.shape!=='line'||live.options.appearance.precision!==4)throw Error(JSON.stringify([initial,live.options]));
  await save(wait);
  await toolbar(()=>{document.querySelector('[data-tool=CLOSE]').click();document.querySelector('.close-workspace [value=close]').click()});
  await wait(()=>toolbar(()=>!!document.querySelector('[data-tool=OPEN]:enabled')));
  await reopen();
  await wait(()=>toolbar(()=>!!document.querySelector('[data-tool=TABLE]:enabled')));
  const restored=await wait(child);
  const current=await state();epoch=current.epoch;
  const frame=await inspect('read');
  const parent=current.windows.find(w=>w.id===restored.sourceId);
  if(restored.id===target.id||JSON.stringify(restored.options)!==JSON.stringify(live.options)||
     JSON.stringify(frame)!==JSON.stringify(initial)||parent.options.cartCamera.join()!=='0.5,0.5,1'||parent.options.legendPosition)
    throw Error(JSON.stringify({initial,frame,before:live.options,after:restored.options}));
  const hit=await call('geoda_class_select',{epoch,id:restored.id,revision:current.revision,categories:[1],mode:'replace'});
  if(hit.matched!==6)throw Error('Class selection');
  if(capture)await capture('outline','[data-cart-outline] .legend-dock');
  const {view:docked}=await patch(restored.id,{dockLegend:true,legendWidth:0,cartColors:[]});
  if(docked.options.legendPosition||docked.options.legendWidth||docked.options.colors||docked.options.camera[2]!==3)
    throw Error('Dock reset');
  return {frame,selected:hit.matched,options:restored.options};
}
module.exports={cartFrame};
