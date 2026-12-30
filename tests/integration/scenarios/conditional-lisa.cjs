async function conditionalLisa({call,toolbar,menu,drive,capture}){
  const start=await require('./classic-menus.cjs').sample(toolbar,call,'Oaxaca');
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
  const {view:parent}=await call('geoda_view_open',{epoch,kind:'lisa26',fields:['p_PHA10'],cluster:true,significance:true});
  const {id}=await wait(async()=>(await state()).windows.find(w=>w.sourceId===parent.id&&w.ready));
  const open=await drive('study',async()=>{
    const q=s=>document.querySelector('[data-linked-lisa] '+s);
    const wait=async f=>{for(let i=0;i<200;i++){if(f())return;await new Promise(r=>setTimeout(r,20))}throw Error(String(f))};
    const choose=async()=>{
      q('[data-lisa-map]').dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,cancelable:true,clientX:40,clientY:100}));
      await wait(()=>q('[data-show-conditional]'));q('[data-show-conditional]').click();
      await wait(()=>q('[data-lisa-variables]'));
    };
    await choose();
    const x=q('#lisa26-Horizontal'),y=q('#lisa26-Vertical');
    if(x.value!=='p_PHA10'||y.value||x.size!==10||y.size!==10)throw Error('Axes');
    const title=q('[data-lisa-variables]').getAttribute('aria-label');
    q('#lisa26-done').click();await wait(()=>!q('[data-lisa-variables]'));
    await choose();
    const select=q('#lisa26-Horizontal');select.value='p_PIND10';select.dispatchEvent(new Event('change',{bubbles:true}));
    await wait(()=>select.value==='p_PIND10');q('#lisa26-split').click();
    return title;
  },'lisaLayout300');
  if(open!==(menu?'条件局部空间关联地图变量':'Conditional LISA Map Variables'))throw Error(open);
  const child=()=>wait(async()=>(await state()).windows.find(w=>w.role==='conditionalLisa'&&w.ready));
  const view=await child();
  const read=(id,map,options={})=>call('geoda_lisa_map',{epoch,id,map,output:'rows',...options});
  const first=await read(view.id,'cluster',{cell:0});
  const x=first.conditional.axes[0];
  if(x.field!=='p_PIND10'||x.breaks.map(b=>b.toFixed(3)).join()!=='7.448,63.412'||first.rows.some(r=>r.cell!==0))throw Error(JSON.stringify(first.conditional));
  for(const [key,map] of [[id,'significance'],[parent.id,'cluster']]){
    const source=await read(key,map);
    if(source.conditional||source.matches!==570)throw Error('Source replaced');
  }
  if(capture)await capture('conditional','[data-conditional-lisa]');
  const parentView=(await state()).windows.find(w=>w.id===parent.id);
  if(!parentView.options.conditionalWindow||!parentView.options.significance||!parentView.options.cluster)throw Error('Lost recipe');
  await call('geoda_view_close',{epoch,id:view.id});
  await wait(async()=>!(await state()).windows.some(w=>w.id===view.id));
  if((await read(id,'significance')).matches!==570)throw Error('Lost significance');
  await call('geoda_view_close',{epoch,id:parent.id});
  const {view:next}=await call('geoda_view_open',{epoch,kind:'lisa26',fields:['p_PHA10'],cluster:false,significance:true,
    conditionalWindow:true,horizontalField:'p_PIND10',hm:'geojenks',hk:2});
  const linked=await child(),second=await read(linked.id,'cluster',{cell:1});
  if(linked.sourceId!==next.id||second.matches!==230||second.conditional.axes[0].breaks[0]!==47.18112755)throw Error('Book example');
  return {open,x,source:parentView.options.conditionalWindow,groups:second.conditional.groups};
}
module.exports={conditionalLisa};
