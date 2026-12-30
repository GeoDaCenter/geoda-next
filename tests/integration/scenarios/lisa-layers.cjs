async function lisaLayers({call,toolbar,menu,source=toolbar,drive,capture}){
  const start=await require('./classic-menus.cjs').sample(toolbar,call,'ChicagoCCA');
  if(menu)await toolbar(()=>{localStorage.setItem('geoda-next.language','zh');window.dispatchEvent(new Event('geoda-next.language'))});
  const state=()=>call('geoda_workspace_state',{});
  const wait=async f=>{
    for(let i=0;i<400;i++){
      const r=await f();if(r)return r;
      await new Promise(r=>setTimeout(r,25));
    }
    throw Error(String(f));
  };
  await call('geoda_weights',{epoch:start,action:'create',kind:'queen',name:'Queen295'});
  const {view}=await call('geoda_view_open',{epoch:start,kind:'lisa26',fields:['TOT_POP'],weights:'Queen295',cluster:true,significance:true});
  await wait(async()=>(await state()).windows.some(w=>w.sourceId===view.id&&w.ready));
  const tools=await drive('study',async()=>{
    const q=s=>document.querySelector('[data-linked-lisa] '+s);
    const items=[...q('[role=toolbar]').querySelectorAll('button')].map(b=>b.dataset.cartTool||b.dataset.lisaTool||'basemap');
    q('[data-lisa-significance="0"]').click();
    for(let i=0;i<200&&!q('[data-marked=true]');i++)await new Promise(r=>setTimeout(r,25));
    q('[data-lisa-tool=add]').click();return items;
  },'lisaLayers295');
  if(tools.join()!=='select,invert,add,settings,zoomIn,zoomOut,pan,fit,basemap,refresh')throw Error('toolbar '+tools);
  await wait(()=>source(()=>!!document.querySelector('#connect-source[open][data-overlay=true]')));
  await source(()=>document.querySelector('[data-source="Sample Data"]').click());
  await wait(()=>source(()=>!!document.querySelector('[data-sample=Carjackings]')));
  await source(()=>document.querySelector('[data-sample=Carjackings]').click());
  const settings=toggle=>drive('layerSettings',async step=>{
    for(let i=0;i<440;i++){
      const dialog=document.querySelector('#layer-settings-dialog[open]');
      if(dialog){
        const current=dialog.querySelector('[data-current=true]');
        const names=[...dialog.querySelectorAll('[data-layer]')].map(e=>e.dataset.name);
        if(step.endsWith(':toggle')){
          const sw=dialog.querySelector('[data-current=false]').parentElement.querySelector('[role=switch]');
          sw.click();
          for(let j=0;j<150&&sw.getAttribute('aria-checked')==='true';j++)await new Promise(r=>setTimeout(r,20));
        }
        dialog.querySelector('#layer-settings-close').click();
        return {names,text:current.textContent};
      }
      await new Promise(r=>setTimeout(r,25));
    }
    throw Error('Layer dialog');
  },'layerDialog244:'+(toggle?'toggle':'open'));
  const list=await settings(false);
  const s=await wait(async()=>{const v=await state();return v.epoch!==start&&v.windows.some(w=>w.role==='significance'&&w.ready)&&v});
  const {epoch}=s,id=s.windows.find(w=>w.role==='significance').id;
  if(list.names.join()!=='ChicagoCCA,Carjackings'||s.selectedCount!==view.summary.cuts[0]||s.rowCount!==77)throw Error(JSON.stringify([list,s.selectedCount,view.summary.cuts]));
  await drive('study',async()=>{
    const q=s=>document.querySelector('[data-linked-lisa] '+s);
    for(let i=0;i<240;i++){
      const el=q('[data-lisa-layer=Carjackings]');
      if(el?.querySelectorAll('circle').length===1412)return;
      await new Promise(r=>setTimeout(r,25));
    }
    throw Error('Missing points '+q('[role=alert]')?.textContent+' '+q('[data-overlays-ready]')?.dataset.overlaysReady);
  },'lisaLayers295');
  const png=()=>call('geoda_lisa_map',{epoch,id,map:'significance',output:'png'});
  const picture=await png();
  if(!picture.layersReady||picture.layers[0].rows!==1412||!picture.layers[0].visible)throw Error('Layer metadata');
  if(capture)await capture('layers','[data-linked-lisa]');
  await drive('study',()=>document.querySelector('[data-linked-lisa] [data-lisa-tool=settings]').click(),'lisaLayers295');
  const current=await settings(true);
  if(!current.text.includes(s.selectedCount+'/77'))throw Error('Selection '+current.text);
  const hidden=await wait(async()=>{const v=await png();return !v.layers[0].visible&&v});
  if(hidden.base64===picture.base64||hidden.selected!==s.selectedCount)throw Error('Layer redraw');
  return {tools,layers:list.names,selected:s.selectedCount,points:picture.layers[0].rows};
}
module.exports={lisaLayers};
