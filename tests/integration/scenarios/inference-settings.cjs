async function inferenceSettings({call,toolbar,menu,drive,capture}){
  const epoch=await require('./classic-menus.cjs').sample(toolbar,call,'Oaxaca');
  if(menu)await toolbar(()=>localStorage.setItem('geoda-next.language','zh'));
  await call('geoda_time_group',{epoch,name:'p_P614NS',labels:['2000','2010','2020'],fields:['p_P614NS00','p_P614NS10','p_P614NS20']});
  const results={};
  const run=fn=>drive('study',fn,'inferenceSettings466');
  for(const [kind,fields,count] of [
    ['diffLocal',['p_P614NS10','p_P614NS00'],50],
    ['ebLocal',['peduc_20','ppov_20'],153],
    ['gearyLocal',['peduc_20'],153],
    ['getis',['peduc_20'],139],
    ['getisStar',['peduc_20'],139]
  ]){
    const linked=kind!=='diffLocal';
    const {view}=await call('geoda_view_open',{epoch,kind,fields,weights:'',cluster:true,significance:linked,permutations:999,seed:123456789,ranges:6,
      ...(kind.startsWith('getis')?{rowStandardized:true}:{})});
    const wait=async threshold=>{
      let parent,child;
      for(let i=0;i<350;i++){
        const {windows}=await call('geoda_workspace_state',{});
        parent=windows.find(w=>w.id===view.id);
        child=windows.find(w=>w.role==='significance'&&w.sourceId===view.id);
        if(parent?.ready&&parent.summary.cutoff===threshold&&(!linked||child?.ready&&child.summary.cutoff===threshold&&child.summary.cuts.join()===parent.summary.cuts.join()))return parent.summary;
        await new Promise(r=>setTimeout(r,20));
      }
      throw Error(JSON.stringify([kind,parent?.summary?.cuts,child?.summary?.cuts,threshold]));
    };
    await wait(.05);
    if(kind==='diffLocal'||kind==='ebLocal'){
      const form=await run(async()=>{
        const root=document.querySelector('[data-linked-lisa]')||document.querySelector('.lisa-root');
        const q=s=>root.querySelector(s);
        const wait=async f=>{for(let i=0;i<180;i++){if(f())return;await new Promise(r=>setTimeout(r,20))}throw Error(String(f))};
        const click=async s=>{await wait(()=>q(s));q(s).click()};
        for(const s of root.matches('[data-linked-lisa]')?['[data-lisa-trigger]','[data-submenu=filter]','[data-custom-inference]']:['#lisa26-options','#lisa-filter-menu','#lisa26-inference'])await click(s);
        await wait(()=>q('form.lisa-popup'));
        const input=q('form.lisa-popup input[type=number]');
        const enter=v=>{
          Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(input,v);
          input.dispatchEvent(new Event('input',{bubbles:true}));
        };
        enter('0');await wait(()=>q('form.lisa-popup button[type=submit]').disabled);
        enter('0.025');await click('[value=bonferroni]');await wait(()=>input.disabled);
        if(input.value!=='0.05'||Number(q('[data-bound=bonferroni]').textContent)!==8.77193e-5)throw Error('bounds');
        await click('[value=fdr]');await wait(()=>q('[value=fdr]').checked);
        await click('[value=alpha]');await wait(()=>!input.disabled&&input.value==='0.025');
        return q('form.lisa-popup').textContent;
      });
      if(!form.includes(menu?'推断设置':'Inference Settings')||!form.includes(menu?'个有效局部检验':'valid local tests'))throw Error(form);
      if(capture)await capture(kind,'form.lisa-popup');
      await run(()=>document.querySelector('form.lisa-popup button[type=submit]').click());
    }else await call('geoda_view_update',{epoch,id:view.id,threshold:.025});
    const {cuts,significant}=await wait(.025);
    if(cuts.join()!==[570-count,count].join()||significant!==count)throw Error(JSON.stringify([kind,cuts,significant]));
    results[kind]=cuts;
    await call('geoda_view_close',{epoch,id:view.id});
  }
  return results;
}
module.exports={inferenceSettings};
