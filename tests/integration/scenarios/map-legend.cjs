const {verifyPlotCopy}=require('../verifyPlotCopy.cjs');
async function mapLegend(host){
  const {toolbar,call,menu,drive,save,reopen,capture}=host;
  const epoch=await require('./classic-menus.cjs').sample(toolbar,call,'ChicagoCCA');
  const state=()=>call('geoda_workspace_state',{});
  if(menu)await toolbar(()=>localStorage.setItem('geoda-next.language','zh'));
  const fields=['TOT_POP','WHITE','UNEMP'];
  const cube=await call('geoda_view_open',{epoch,kind:'3d',fields,neighbors:true});
  const rotated=await call('geoda_view_update',{epoch,id:cube.view.id,roll:12});
  if(rotated.view.options.neighbors!==true||rotated.view.summary.neighborCount!==0)throw Error('No graph');
  await call('geoda_view_close',{epoch,id:cube.view.id});
  const {view}=await call('geoda_view_open',{epoch,kind:'conditional',fields,facet:'map',hm:'geoquantile',vm:'geoquantile',
    hk:3,vk:3,theme:'box15',digits:2,displayFixed:true});
  const {id,summary}=view;
  const wait=async f=>{
    for(let i=0;i<350;i++){const v=await f();if(v)return v;await new Promise(r=>setTimeout(r,20))}
    throw Error(String(f));
  };
  const current=async()=> (await state()).windows.find(w=>w.kind==='conditional'&&w.ready);
  if(summary.legend.map(c=>c.count).join()!=='0,19,19,20,17,2'||summary.counts[8]!==4)throw Error(JSON.stringify(summary));
  const display=await drive('study',async()=>{
    const root=document.querySelector('.m20'),q=s=>root.querySelector(s);
    const wait=async f=>{
      for(let i=0;i<300;i++){if(f())return;await new Promise(r=>setTimeout(r,20))}
      throw Error(String(f)+' '+root.innerText.slice(-280));
    };
    const frame=()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
    await wait(()=>q('.legend-resize')&&q('[data-micromap]'));
    const sep=q('.legend-resize'),dock=q('.legend-dock'),original=dock.offsetWidth;
    const send=(el,type,x,y)=>el.dispatchEvent(new PointerEvent(type,{bubbles:true,pointerId:15,button:0,clientX:x,clientY:y}));
    send(sep,'pointerdown',original,80);send(sep,'pointermove',original+48,80);
    send(sep,'pointerup',original+48,80);await frame();
    if(dock.offsetWidth!==original+48)throw Error('Width '+[original,dock.offsetWidth]);
    dock.dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,button:2,cancelable:true}));
    await wait(()=>q('[data-legend-fixed]'));
    const select=q('[data-legend-digits]');
    if(select.value!=='3'||q('[data-legend-fixed]').checked)throw Error('Legend defaults');
    select.value='1';select.dispatchEvent(new Event('change',{bubbles:true}));
    q('[data-legend-fixed]').click();q('dialog button[type=submit]').click();
    await wait(()=>!q('dialog')&&q('[data-multi-class="1"] span').textContent.includes('673.0'));
    const ticks=s=>[...root.querySelectorAll(s)].map(el=>el.textContent).sort().join();
    if(ticks('[data-horizontal]')!=='21767.00,38908.50'||ticks('[data-vertical]')!=='11594.50,1856.00')throw Error('Divider precision');
    const svg=q('[data-micromap]'),b=svg.querySelectorAll('g rect')[8].getBBox();
    const at=(type,x,y)=>{
      const p=new DOMPoint(x,y).matrixTransform(svg.getScreenCTM());
      send(svg,type,p.x,p.y);
    };
    at('pointerdown',b.x+2,b.y+2);at('pointermove',b.x+b.width-2,b.y+b.height-2);await frame();
    at('pointerup',b.x+b.width-2,b.y+b.height-2);
    await wait(()=>svg.querySelectorAll('[data-selected=true]').length===4);
    return {width:dock.offsetWidth,label:sep.getAttribute('aria-label'),selected:svg.querySelectorAll('[data-selected=true]').length};
  },'mapLegend254');
  await wait(async()=> (await state()).selectedCount===4&&(await current())?.options.legendFixed);
  if(capture)await capture('legend','.m20[data-explore=conditional]');
  const copied=await verifyPlotCopy(host,epoch,id,'mapLegend254');
  await call('geoda_view_update',{epoch,id,legendPosition:[.55,.35]});
  await save(wait);
  await toolbar(()=>{document.querySelector('[data-tool=CLOSE]').click();document.querySelector('.close-workspace [value=close]').click()});
  await wait(()=>toolbar(()=>!!document.querySelector('[data-tool=OPEN]:enabled')));
  await reopen();
  await wait(()=>toolbar(()=>!!document.querySelector('[data-tool=TABLE]:enabled')));

  const next=await wait(current),o=next.options;
  if(o.legendWidth!==display.width||o.legendPosition.join()!=='0.55,0.35'||o.displayDigits!==1||
    !o.legendFixed||!o.displayFixed||o.digits!==2)throw Error(JSON.stringify(o));
  const {view:docked}=await call('geoda_view_update',{epoch:(await state()).epoch,id:next.id,dockLegend:true,legendWidth:0});
  if(docked.options.legendPosition||docked.options.legendWidth)throw Error('Reset');
  return {display,copied,counts:summary.counts,restore:true};
}
module.exports={mapLegend};
