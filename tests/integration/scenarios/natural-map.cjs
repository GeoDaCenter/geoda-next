async function naturalMap({call,toolbar,drive,menu,capture,save,reopen}){
  const sample=name=>require('./classic-menus.cjs').sample(toolbar,call,name);
  let epoch=await sample('ChicagoCCA');
  if(menu)await toolbar(()=>localStorage.setItem('geoda-next.language','zh'));
  const state=()=>call('geoda_workspace_state',{});
  const wait=async f=>{
    for(let i=0;i<500;i++){
      const value=await f();if(value)return value;
      await new Promise(r=>setTimeout(r,25));
    }
    throw Error(String(f));
  };
  async function close(){
    await toolbar(()=>{
      document.querySelector('[data-tool=CLOSE]').click();
      document.querySelector('.close-workspace [value=close]').click();
    });
    await wait(()=>toolbar(()=>!!document.querySelector('[data-tool=OPEN]:enabled')));
  }
  const open=(field,k)=>call('geoda_view_open',{epoch,kind:'mapView',fields:[field],style:'geojenks',k});
  function check(view,expected,classic=true){
    const {options,summary}=view;
    if(summary.maps[0].counts.join()!==expected||options.naturalBreaks!==(classic?'classic':'exact')||
      summary.naturalBreaks!==options.naturalBreaks||summary.naturalSeed!==(classic?123456789:undefined))
      throw Error(JSON.stringify([expected,options,summary.maps,summary.naturalBreaks,summary.naturalSeed]));
    return summary.maps[0];
  }
  const chicago=(await open('TOT_POP',3)).view;
  const three=check(chicago,'38,28,11');
  const action=step=>drive('study',async step=>{
    const root=document.querySelector('[data-study=mapView]'),q=s=>root.querySelector(s);
    const wait=async f=>{
      for(let i=0;i<260;i++){if(f())return;await new Promise(r=>setTimeout(r,28))}
      throw Error(String(f)+' '+root.innerText.slice(-350));
    };
    q('[data-panel]').dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,cancelable:true}));
    await wait(()=>q('[data-natural-classic]'));
    if(!q('[data-natural-classic]').checked)throw Error('Expected classic');
    if(step.endsWith(':five')){
      q('[data-change=map-geojenks-5]').click();
      await wait(()=>q('[data-bin="4"]'));
      const labels=q('.stat-legend').textContent;
      if(!labels.includes('31009')||q('.stat-legend input').value!=='#ffffd4')throw Error('Legend '+labels);
      return labels;
    }
    const label=q('[data-natural-classic]').parentElement.textContent;
    q('[data-natural-classic]').click();
    await wait(()=>q('[data-bin="0"]')?.dataset.count==='9');
    return label;
  },'naturalMap350:'+step);
  const labels=await action('five');
  const five=check(await wait(async()=>(await state()).windows.find(w=>w.id===chicago.id&&w.ready&&w.options.k===5)),'14,26,18,11,8');
  const exact=check((await call('geoda_view_update',{epoch,id:chicago.id,naturalBreaks:'exact',k:3})).view,'40,26,11',false);
  await close();
  epoch=await sample('Ceara');
  const book=check((await open('housing',5)).view,'13,41,69,55,6');
  if(capture)await capture('figure47','[data-study=mapView] .stat-legend [data-bin="4"]');
  await save(wait);
  await close();
  await reopen();
  await wait(()=>toolbar(()=>!!document.querySelector('[data-tool=TABLE]:enabled')));
  const map=await wait(async()=>{
    const s=await state();
    return s.epoch!==epoch&&s.windows.find(w=>w.kind==='mapView'&&w.ready);
  });
  check(map,'13,41,69,55,6');
  const item=await action('toggle');
  const alternate=check(await wait(async()=>(await state()).windows.find(w=>w.id===map.id&&w.ready&&w.options.naturalBreaks==='exact')),'9,36,66,67,6',false);
  return {three,labels,five,exact,book,item,alternate};
}
module.exports={naturalMap};
