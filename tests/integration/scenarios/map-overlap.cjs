async function mapOverlap({call,toolbar,menu,drive,capture}){
  const epoch=await require('./classic-menus.cjs').sample(toolbar,call,'Carjackings');
  if(menu)await toolbar(()=>localStorage.setItem('geoda-next.language','zh'));
  const state=()=>call('geoda_workspace_state',{epoch});
  const {view}=await call('geoda_view_open',{epoch,kind:'mapView',fields:['Beat'],style:'geoquantile',k:5});
  const act=step=>drive('study',async step=>{
    const root=document.querySelector('[data-study=mapView]'),svg=root.querySelector('svg[data-panel]');
    const points=Array.from(svg.querySelectorAll('circle[data-slot]'),p=>[p.cx.baseVal.value,p.cy.baseVal.value]);
    const m=svg.getScreenCTM();
    const probe=points.map(([x,y],i)=>({i,x,y,
      near:points.flatMap(([u,v],j)=>Math.hypot(x-u,y-v)*m.a<=Math.sqrt(16.5)?[j]:[]),
      hit:points.flatMap(([u,v],j)=>Math.max(Math.abs(x-u),Math.abs(y-v))*m.a<=1?[j]:[])}))
      .find(p=>p.near.length>3&&p.hit.length>1);
    if(!probe||points.length!==1412)throw Error('Dense points');
    const {x,y,i,near,hit}=probe;
    const p=new DOMPoint(x,y).matrixTransform(m);
    const node=svg.querySelector('circle[data-slot="'+i+'"]');
    const pointer=type=>node.dispatchEvent(new PointerEvent(type,{bubbles:true,clientX:p.x,clientY:p.y,pointerId:6,button:0,shiftKey:step.endsWith(':shift')}));
    pointer('pointerover');pointer('pointermove');
    const expected=near.slice(0,3).map(i=>'#'+(i+1)).join(', ')+'…';
    const text=()=>root.querySelector('[data-map-hover]')?.innerText;
    for(let i=0;i<100&&!text()?.includes(expected);i++)await new Promise(r=>setTimeout(r,25));
    if(!text()?.includes(expected))throw Error('Expected '+expected+' saw '+text());
    pointer('pointerdown');pointer('pointerup');
    return {x,y,hit,expected};
  },'mapOverlap503:'+step);
  const wait=async n=>{
    for(let i=0;i<300;i++){const s=await state();if(s.selectedCount===n)return s;await new Promise(r=>setTimeout(r,25))}
    throw Error('Expected count '+n+' got '+(await state()).selectedCount);
  };
  const {x,y,hit,expected}=await act('click');
  const first=await wait(hit.length);
  if(capture)await capture('overlap','[data-map-hover]');
  const click=async (shift=false)=>call('geoda_spatial_select',{epoch,id:view.id,revision:(await state()).revision,
    bounds:[x/620,y/500,x/620,y/500],shape:'rectangle',shift});
  const cleared=await click();
  if(cleared.selectedCount!==0||cleared.matched!==hit.length)throw Error('Toggle');
  const same=await click();
  if(first.selectedKeys.join()!==same.selectedKeys.join())throw Error('Different hit keys');
  await act('click');await wait(0);
  const {rows}=await call('geoda_table_read',{epoch,fields:['Beat'],limit:20});
  const other=rows.find(r=>!same.selectedKeys.includes(r.key)).key;
  await call('geoda_selection',{epoch,revision:(await state()).revision,mode:'replace',keys:[other]});
  await act('shift');await wait(hit.length+1);
  const last=await click(true);
  if(last.selectedKeys.join()!==String(other))throw Error('Shift selection');
  return {expected,overlap:hit.length,remaining:last.selectedCount};
}
module.exports={mapOverlap};
