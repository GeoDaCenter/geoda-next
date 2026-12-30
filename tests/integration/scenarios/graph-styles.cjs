async function graphStyles({call,toolbar,menu,drive,capture,save,reopen}){
  const epoch=await require('./classic-menus.cjs').sample(toolbar,call,'ChicagoCCA');
  if(menu)await toolbar(()=>localStorage.setItem('geoda-next.language','zh'));
  const state=()=>call('geoda_workspace_state',{});
  const wait=async(f,label)=>{
    for(let i=0;i<640;i++){
      const r=await f();if(r)return r;
      await new Promise(r=>setTimeout(r,25));
    }
    throw Error(label||String(f));
  };
  const weightsName='ChicagoRook343';
  await call('geoda_weights',{epoch,action:'create',kind:'rook',name:weightsName});
  await call('geoda_weights',{epoch,action:'create',kind:'queen',name:'Active345'});
  const matrix=await call('geoda_weights',{epoch,action:'inspect',name:weightsName,limit:1});
  const {key,neighbors}=matrix.rows[0];
  const open=opts=>call('geoda_connectivity',{epoch,weightsName,...opts});
  for(const opts of [{connectivity:'map',display:{hideMap:true}},{connectivity:'histogram',display:{showGraph:true}},
    {connectivity:'graph',display:{edgeColor:'blue'}}]){
    let rejected=false;try{await open(opts)}catch{rejected=true}
    if(!rejected)throw Error('Invalid settings');
  }
  const {view}=await open({connectivity:'graph'});
  const graph=await drive('study',async()=>{
    const q=s=>document.querySelector('[data-standalone=graph] '+s);
    const tick=()=>new Promise(r=>setTimeout(r,32));
    const wait=async f=>{for(let i=0;i<280;i++){if(f())return;await tick()}throw Error(String(f))};
    const change=async(k,value)=>{
      const el=q('[data-connect="'+k+'"]');
      if(!el||el.disabled)throw Error(k);
      if(value===undefined)el.click();
      else{
        Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el),'value').set.call(el,value);
        el.dispatchEvent(new Event('change',{bubbles:true}));
      }
      await tick();
    };
    await wait(()=>q('[data-connectivity-edges]'));
    const edges=q('[data-connectivity-edges]').getAttribute('d').split('M').length-1;
    q('.wm-viewport svg').dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,cancelable:true,clientX:128,clientY:135}));
    await wait(()=>q('[data-submenu=Connectivity]'));
    q('[data-submenu=Connectivity]').click();
    await wait(()=>q('[data-connect=thickness]'));
    if(!q('[data-connect=neighborFill]').disabled)throw Error('Neighbor controls');
    await change('thickness','strong');
    await change('edgeColor','#2244aa');
    await change('hideMap');
    if(q('path[data-slot]')||q('[data-connectivity-edges]').getAttribute('stroke-width')!=='2')throw Error('Hide Map');
    await change('showGraph');
    if(q('[data-connectivity-edges]')||!q('path[data-slot]')||!q('[data-connect=hideMap]').disabled||
      !q('[data-connect=selectedFill]').disabled||q('[data-connect=hideMap]').checked)throw Error('Show Graph');
    await change('showNeighbors');
    await change('neighborFill','#ffdd11');
    return edges;
  },'graphStyles345');
  if(graph!==179)throw Error('Undirected edge count '+graph);
  const display=await wait(async()=>{
    const o=(await state()).windows.find(w=>w.id===view.id)?.options.display;
    return o?.neighborFill==='#ffdd11'&&o;
  });
  if(display.edgeColor!=='#2244aa')throw Error(JSON.stringify(display));
  await open({id:view.id,display:{showGraph:true,hideMap:true}});
  if(capture)await capture('edges','[data-standalone=graph] [data-connectivity-edges]');
  const map=await open({connectivity:'map',display:{neighborFill:'#fffbaa',selectedFill:'#224466'}});
  await call('geoda_selection',{epoch,revision:(await state()).revision,keys:[key],mode:'replace'});
  const linked=await drive('study',async()=>{
    const q=s=>document.querySelector('[data-standalone=map] '+s);
    for(let i=0;i<300;i++){
      const marker=q('path[fill="#224466"]');
      if(marker)return document.querySelectorAll('[data-standalone=map] path[fill="#fffbaa"]').length;
      await new Promise(r=>setTimeout(r,30));
    }
    throw Error('Missing selection');
  },'neighborStyles345');
  if(linked!==neighbors||!map.view.options.display.showNeighbors)throw Error(JSON.stringify({linked,neighbors}));
  if(capture)await capture('map','[data-standalone=map] path[fill="#224466"]');
  await save(wait);
  await toolbar(()=>{
    document.querySelector('[data-tool=CLOSE]').click();
    document.querySelector('.close-workspace [value=close]').click();
  });
  await wait(()=>toolbar(()=>!!document.querySelector('[data-tool=OPEN]:enabled')));
  await reopen();
  await wait(()=>toolbar(()=>!!document.querySelector('[data-tool=TABLE]:enabled')));
  const final=await wait(async()=>{
    const s=await state();
    return s.epoch!==epoch&&s.windows.filter(w=>w.ready&&w.kind==='weights22').length===2&&s;
  },'Reopen two windows');
  const windows=final.windows.filter(w=>w.kind==='weights22').map(w=>w.options);
  const g=windows.find(o=>o.connectivity==='graph')?.display,m=windows.find(o=>o.connectivity==='map')?.display;
  if(!g?.hideMap||g.thickness!=='strong'||g.edgeColor!=='#2244aa'||m?.neighborFill!=='#fffbaa'||m.showGraph||
    windows.some(w=>w.weightsName!==weightsName)||final.activeWeights!=='Active345')throw Error(JSON.stringify(windows));
  return {windows,linked,graph};
}
module.exports={graphStyles};
