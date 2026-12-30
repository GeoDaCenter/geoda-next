async function independentAlpha({call,toolbar,drive,menu,save,reopen,capture}){
  const epoch=await require('./classic-menus.cjs').sample(toolbar,call,'Ceara');
  if(menu)await toolbar(()=>localStorage.setItem('geoda-next.language','zh'));
  const state=()=>call('geoda_workspace_state',{});
  const wait=async f=>{
    for(let i=0;i<400;i++){const v=await f();if(v)return v;await new Promise(r=>setTimeout(r,25))}
    throw Error(String(f));
  };
  const {view:map}=await call('geoda_view_open',{epoch,kind:'mapView',fields:['housing'],style:'geojenks',k:5,selectionAlpha:[204,51]});
  const {rows}=await call('geoda_table_read',{epoch,fields:['housing'],limit:6});
  const selection=await call('geoda_selection',{epoch,revision:(await state()).revision,keys:rows.map(r=>r.key),mode:'replace'});
  const verify=step=>drive('study',async step=>{
    const cart=step.endsWith(':cart'),q=s=>document.querySelector('[data-study='+(cart?'cartogram':'mapView')+'] '+s);
    const wait=async f=>{
      for(let i=0;i<280;i++){if(f())return;await new Promise(r=>setTimeout(r,22))}
      throw Error(step+' '+String(f)+' '+document.body.innerText.slice(-180));
    };
    const hits=()=>[...q('svg[data-panel]').querySelectorAll('[data-selected=true]')];
    await wait(()=>q('svg[data-panel]')&&hits().length===6);
    const read=(chosen,other)=>{
      const marks=Array.from(q('svg[data-panel]').querySelectorAll('[data-selected]'));
      if(marks.length!==184||marks.some(e=>+e.getAttribute('opacity')!==(e.dataset.selected==='true'?chosen:other)/255))
        throw Error(step+' wrong opacity '+[marks.length,Array.from(new Set(marks.map(e=>e.getAttribute('opacity'))))]);
    };
    if(step.endsWith(':updated')){read(153,0);return true}
    read(cart?255:204,cart?50:51);
    if(!cart)return true;
    const colors=hits().map(e=>e.getAttribute('fill')).join();
    q('[data-bin="1"]').dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,cancelable:true}));
    await wait(()=>q('#map-unselected-alpha'));
    q('.selection-transparency summary').click();
    const label=q('.selection-transparency summary').innerText;
    const el=q('#map-unselected-alpha');
    if(+el.value!==50)throw Error('Wrong plot default');
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(el,'102');
    el.dispatchEvent(new Event('input',{bubbles:true}));
    await wait(()=>q('output[for=map-unselected-alpha]').value==='0.60');
    q('#legend-apply').click();
    await wait(()=>!q('#legend-options'));
    read(255,102);
    if(colors!==hits().map(e=>e.getAttribute('fill')).join())throw Error('Swapped palette');
    return label;
  },'independentAlpha497:'+step);
  await verify('initial');
  await call('geoda_view_update',{epoch,id:map.id,selectionAlpha:[153,0]});
  await verify('updated');
  const {view:cart}=await call('geoda_view_open',{epoch,kind:'cartogram',fields:['housing','housing']});
  const label=await verify('cart');
  if(label!==(menu?'选区透明度':'Selection transparency'))throw Error(label);
  if(capture)await capture('circles','[data-study=cartogram] circle[data-selected=true]');
  const pair=(s,kind)=>s.windows.find(w=>w.kind===kind&&w.ready)?.options.appearance?.selectionAlpha?.join();
  const both=s=>pair(s,'mapView')==='153,0'&&pair(s,'cartogram')==='255,102';
  const before=await wait(async()=>{const s=await state();return both(s)&&s});
  if(before.revision!==selection.revision||before.selectedCount!==6||map.id===cart.id||
     (await call('geoda_map_state',{})).legend.selectionAlpha.join()!=='255,80')throw Error('Unexpected cross-window change');
  await save(wait);
  await toolbar(()=>{document.querySelector('[data-tool=CLOSE]').click();document.querySelector('.close-workspace [value=close]').click()});
  await wait(()=>toolbar(()=>!!document.querySelector('[data-tool=OPEN]:enabled')));
  await reopen();
  await wait(()=>toolbar(()=>!!document.querySelector('[data-tool=TABLE]:enabled')));
  await wait(async()=>{const s=await state();return !s.empty&&s.epoch!==epoch&&both(s)});
  return {map:pair(before,'mapView'),cart:pair(before,'cartogram'),selected:before.selectedCount,label};
}
module.exports={independentAlpha};
