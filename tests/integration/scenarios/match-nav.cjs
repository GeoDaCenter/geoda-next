async function matchNav({call,toolbar,menu,drive,capture}){
  const start=await require('./classic-menus.cjs').sample(toolbar,call,'ChicagoSDOH');
  if(menu)await toolbar(()=>{localStorage.setItem('geoda-next.language','zh');window.dispatchEvent(new Event('geoda-next.language'))});
  const state=()=>call('geoda_workspace_state',{});
  const wait=async f=>{
    for(let i=0;i<400;i++){
      const r=await f();if(r)return r;
      await new Promise(r=>setTimeout(r,25));
    }
    throw Error(String(f));
  };
  const epoch=start;
  const {view}=await call('geoda_view_open',{epoch,kind:'neighborMatch',fields:['ChldPvt14','EP_CROWD','EP_UNINSUR'],epsg:4326});
  const id=view.id;
  if(view.summary.counts.map(v=>v.n).join()!=='684,99,8')throw Error('Match counts');
  const moved=await drive('study',async()=>{
    const root=document.querySelector('[data-study=neighborMatch]'),q=s=>root.querySelector(s),svg=()=>q('.nm-canvas svg');
    const wait=async f=>{
      for(let i=0;i<250;i++){if(f())return;await new Promise(r=>setTimeout(r,20))}
      throw Error(String(f)+' '+q('.lisa-summary')?.textContent);
    };
    const button=k=>q('[data-cart-tool='+k+']');
    const mode=async k=>{button(k).click();await wait(()=>button(k).getAttribute('aria-pressed')==='true')};
    const pointer=(event,x,y)=>svg().dispatchEvent(new PointerEvent(event,{pointerId:8,bubbles:true,clientX:x,clientY:y,button:0}));
    await wait(()=>button('invert')&&svg());
    q('[data-match-card="2"]').click();
    await wait(()=>root.querySelectorAll('[data-marked=true]').length===8);
    button('invert').click();
    await wait(()=>root.querySelectorAll('[data-marked=true]').length===783);
    const {x,y,width:w,height:h}=svg().getBoundingClientRect();
    await mode('zoomIn');
    pointer('pointerdown',x+.25*w,y+.25*h);
    pointer('pointermove',x+.7*w,y+.65*h);
    await wait(()=>q('[data-zoom-box]'));
    pointer('pointerup',x+.7*w,y+.65*h);
    await wait(()=>svg().viewBox.baseVal.width<584&&!q('[data-zoom-box]'));
    const box=()=>svg().getAttribute('viewBox'),zoomed=box();
    await mode('pan');
    pointer('pointerdown',x+w*.5,y+h*.5);pointer('pointermove',x+w*.58,y+h*.54);
    pointer('pointerup',x+w*.58,y+h*.54);
    await wait(()=>box()!==zoomed);
    const final=box(),last=svg();
    button('refresh').click();
    await wait(()=>svg()!==last);
    if(final!==box()||root.querySelectorAll('[data-marked=true]').length!==783)throw Error('Refresh lost view state');
    const labels=Array.from(root.querySelectorAll('.cart-tools button'),e=>e.title);
    if(labels.length!==10||labels.some(v=>!v))throw Error(JSON.stringify(labels));
    await mode('zoomOut');pointer('pointerdown',x+w*.5,y+h*.5);pointer('pointerup',x+w*.5,y+h*.5);
    await wait(()=>box()!==final);
    button('fit').click();await wait(()=>box()==='0 0 584 370'&&button('select').getAttribute('aria-pressed')==='true');
    button('invert').click();
    await wait(()=>root.querySelectorAll('[data-marked=true]').length===8);
    q('[data-lisa-basemap]').click();await wait(()=>document.querySelector('#base36[open]'));
    document.querySelector('#base36 footer button[type=button]').click();await wait(()=>!document.querySelector('#base36'));
    return {final,labels};
  },'matchNav318');
  const nav=(id,opts={})=>call('geoda_lisa_navigate',{id,epoch,map:'matches',...opts});
  const original=await nav(id);
  const atlas=await nav(id,{basemap:'atlas',transparency:24,camera:[.57,.32,1.9]});
  if(original.camera.join()!=='0.5,0.5,1'||atlas.background!=='offline'||(await state()).selectedCount!==8)throw Error(JSON.stringify(atlas));
  if(capture)await capture('atlas','[data-study=neighborMatch]');
  await call('geoda_view_update',{epoch,id,matchPanel:'graphs'});
  const children=await wait(async()=>{
    const list=(await state()).windows.filter(w=>w.ready&&w.sourceId===id&&w.map==='matches');
    if(list.length===2)return list;
  });
  const second=await nav(children[0].id,{camera:[.58,.45,2.1],basemap:'earth',monochrome:true});
  const third=await nav(children[1].id);
  if(!second.style.monochrome||second.background!=='offline'||third.style.basemap!=='none'||third.camera[2]!==1)throw Error('Leaked settings');
  const counts=await call('geoda_neighbor_match',{epoch,id,cardinality:2});
  if(counts.matches!==8||counts.rows.some(r=>!r.selected))throw Error('Lost selection');
  return {moved,atlas:atlas.camera,second:second.camera,third:third.camera,selected:counts.matches};
}
module.exports={matchNav};
