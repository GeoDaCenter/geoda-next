const {verifyPlotCopy}=require('../verifyPlotCopy.cjs');
async function pcpDrag(host){
  const {call,toolbar,drive,capture,menu}=host;
  const epoch=await require('./classic-menus.cjs').sample(toolbar,call,'ChicagoCCA');
  if(menu)await toolbar(()=>localStorage.setItem('geoda-next.language','zh'));
  const fields=['TOT_POP','A5_19','WHITE','UNEMP'];
  const state=()=>call('geoda_workspace_state',{});
  const {view}=await call('geoda_view_open',{epoch,kind:'pcp',fields,colorField:fields[0],theme:'geoquantile',k:4});
  const id=view.id,revision=(await state()).revision;
  const draw=await drive('study',async()=>{
    const root=document.querySelector('.m20'),q=s=>root.querySelector(s);
    const order=()=>Array.from(root.querySelectorAll('[data-axis68]'),el=>el.dataset.axis68).join();
    const wait=async f=>{
      for(let i=0;i<240;i++){if(f())return;await new Promise(r=>setTimeout(r,20))}
      throw Error(String(f)+' '+order());
    };
    await wait(()=>q('[data-handle="2"]')&&q('[data-multi-class="3"]'));
    const original=order();
    function drag(from,where,end='pointerup'){
      const handle=i=>q('[data-handle="'+i+'"]'),b=handle(from);
      const y=i=>handle(i).getBoundingClientRect().top+6;
      const send=(type,clientY)=>b.dispatchEvent(new PointerEvent(type,{clientY,pointerId:7,bubbles:true,button:0}));
      const target=y(0)+(y(1)-y(0))*where;
      send('pointerdown',y(from));send('pointermove',target);
      if(q('.pcp-guide').hidden)throw Error('Missing guide');
      send(end,target);
      if(!q('.pcp-guide').hidden||b.style.transform)throw Error('Guide remained');
    }
    drag(2,1.2);
    await new Promise(requestAnimationFrame);
    if(order()!==original)throw Error('Moved before crossing');
    drag(2,-.05,'pointercancel');
    await new Promise(requestAnimationFrame);
    if(order()!==original)throw Error('Cancel');
    drag(2,.18);
    await wait(()=>order()==='TOT_POP,WHITE,A5_19,UNEMP'&&root.getAttribute('aria-busy')==='false');
    const labels=Array.from(root.querySelectorAll('[data-multi-class] span'),el=>el.innerText);
    return {order:order(),labels};
  },'pcpDrag253');
  const get=async()=> (await state()).windows.find(w=>w.id===id&&w.ready);
  let current;
  for(let i=0;i<120;i++){
    current=await get();
    if(current?.fields.join()===draw.order)break;
    await new Promise(r=>setTimeout(r,20));
  }
  const {legend,counts,axes}=current.summary;
  const expected=['[2006 : 18913]','[18933 : 27503]','[29936 : 45909]','[49805 : 101316]'];
  if(counts.join()!=='19,19,20,19'||legend.map(l=>l.label).join()!==expected.join()||draw.labels.join()!==expected.join()||
     legend.map(l=>l.color).join()!=='#ffffd4,#fed98e,#fe9929,#cc4c02'||axes[1].sd.toFixed(4)!=='16008.1311')
    throw Error(JSON.stringify({legend,draw,counts,axes}));
  if(capture)await capture('pcp-drag','.m20[data-explore=pcp]');
  const copied=await verifyPlotCopy(host,epoch,id,'pcpDrag253');
  const {view:back}=await call('geoda_view_update',{epoch,id,fields,standard:true});
  if(back.options.colorField!==fields[0]||back.fields.join()!==fields.join()||revision!==(await state()).revision)
    throw Error('Classification or selection changed');
  return {draw,counts,copied};
}
module.exports={pcpDrag};
