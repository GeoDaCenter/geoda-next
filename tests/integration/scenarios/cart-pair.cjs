async function cartPair({call,toolbar,drive,menu,capture}){
  const epoch=await require('./classic-menus.cjs').sample(toolbar,call,'Ceara');
  if(menu)await toolbar(()=>localStorage.setItem('geoda-next.language','zh'));
  const wait=async f=>{
    for(let i=0;i<500;i++){
      const v=await f();if(v)return v;
      await new Promise(r=>setTimeout(r,25));
    }
    throw Error(String(f));
  };
  const state=()=>call('geoda_workspace_state',{});
  const {view}=await call('geoda_view_open',{epoch,kind:'cartogram',fields:['housing','housing'],
    cartOrder:[5,4,3,2,1,0],linkedMap:true,cartColors:['#08519c','#3182bd','#9ecae1','#fee6ce','#fd8d3c','#a63603']});
  const child=await wait(async()=>(await state()).windows.find(w=>w.ready&&w.sourceId===view.id&&w.role==='outline'));
  if(child.id===view.id||child.summary.legend.map(l=>l.count).join()!=='1,43,48,46,40,6')throw Error(JSON.stringify(child));
  const select=async(id,n)=>call('geoda_class_select',{epoch,id,revision:(await state()).revision,categories:[n],mode:'replace'});
  const one=await select(view.id,1);
  if(one.matched!==1)throw Error('Source class order');
  const code=await drive('study',async()=>{
    const root=document.querySelector('[data-cart-outline]'),q=s=>root.querySelector(s);
    const wait=async f=>{
      for(let i=0;i<250;i++){if(f())return;await new Promise(r=>setTimeout(r,24))}
      throw Error(String(f)+' '+root.innerText.slice(-200));
    };
    await wait(()=>q('path[data-selected=true]'));
    const hit=q('path[data-selected=true]'),svg=q('svg[data-panel]');
    if(!q('.legend-dock .legend-resize')||hit.getAttribute('fill')!=='#a63603'||hit.getAttribute('opacity')!=='1'||
      root.querySelectorAll('path[data-selected=false][opacity="'+(80/255)+'"]').length!==183)throw Error('Linked paint');
    const button=name=>q('[data-cart-tool='+name+']');
    const label=button('zoomIn').title;
    button('zoomIn').click();
    await wait(()=>button('zoomIn').getAttribute('aria-pressed')==='true');
    const {x,y,width,height}=svg.getBoundingClientRect();
    const click=el=>{
      for(const type of ['pointerdown','pointerup'])el.dispatchEvent(new PointerEvent(type,
        {bubbles:true,pointerId:13,clientX:x+width/2,clientY:y+height/2,button:0,buttons:type==='pointerdown'?1:0}));
    };
    click(svg);
    await wait(()=>svg.viewBox.baseVal.width===310);
    button('fit').click();
    await wait(()=>svg.viewBox.baseVal.width===620);
    svg.dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,cancelable:true,clientX:200,clientY:100}));
    await wait(()=>q('[data-submenu="Selection Shape"]'));
    q('[data-submenu="Selection Shape"]').click();
    await wait(()=>q('[data-lisa-shape=circle]'));
    q('[data-lisa-shape=circle]').click();
    await wait(()=>!q('[data-lisa-shape=circle]')?.getClientRects().length);
    click(q('path[data-slot="20"]'));
    await wait(()=>q('path[data-slot="20"][data-selected=true]'));
    return label;
  },'cartPair356');
  const row=(await call('geoda_analysis_rows',{epoch,id:view.id,offset:20,limit:1})).rows[0];
  const after=await state();
  if(after.selectedCount!==1||after.selectedKeys[0]!==row.key||row.value!==5||row.category!==2||
    after.windows.find(w=>w.id===view.id).options.cartCamera.join()!=='0.5,0.5,1')throw Error(JSON.stringify([after.selectedKeys,row]));
  if(capture)await capture('linked','[data-cart-outline] path[data-selected=true]');
  const group=await select(child.id,2);
  if(group.matched!==43||!group.selectedKeys.includes(row.key))throw Error('Linked category order');
  return {code,one:one.matched,linked:row.key,group:group.matched};
}
module.exports={cartPair};
