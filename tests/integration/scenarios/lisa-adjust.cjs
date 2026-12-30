async function lisaAdjust({call,toolbar,menu,drive,capture}){
  const epoch=await require('./classic-menus.cjs').sample(toolbar,call,'Oaxaca');
  if(menu)await toolbar(()=>localStorage.setItem('geoda-next.language','zh'));
  const {view:main}=await call('geoda_view_open',{epoch,kind:'lisa26',fields:['p_PHA10'],cluster:true,significance:true});
  const wait=async correction=>{
    for(let i=0;i<250;i++){
      const {windows}=await call('geoda_workspace_state',{});
      const child=windows.find(v=>v.sourceId===main.id&&v.role==='significance');
      const source=windows.find(v=>v.id===main.id);
      if(child?.ready&&child.summary.correction===correction&&source.options.correction===correction)return child;
      await new Promise(r=>setTimeout(r,30));
    }
    throw Error('Not synchronized '+correction);
  };
  const {id}=await wait('alpha');
  const title=await drive('study',async()=>{
    const q=s=>document.querySelector('[data-linked-lisa] '+s);
    const wait=async f=>{
      for(let i=0;i<160;i++){if(f())return;await new Promise(r=>setTimeout(r,20))}
      throw Error(String(f));
    };
    q('[data-lisa-trigger]').click();
    await wait(()=>q('[data-submenu=filter]'));
    q('[data-submenu=filter]').click();
    await wait(()=>q('[data-custom-inference]'));
    if(q('[data-threshold="0.0001"]').disabled||!q('[data-threshold="0.0001"]').title||q('[data-threshold="0.001"]').title)throw Error('permutation floor');
    q('[data-custom-inference]').click();
    await wait(()=>q('[data-linked-inference]'));
    for(const k of ['bonferroni','fdr'])if(Number(q('[data-bound='+k+']').textContent)!==8.77193e-5)throw Error('bound '+k);
    const input=q('[data-linked-inference] [type=number]');
    if(input.value!=='0.05'||!q('[value=alpha]').checked)throw Error('alpha');
    q('[value=bonferroni]').click();
    await wait(()=>input.disabled);
    return q('[data-linked-inference] h3').textContent;
  },'lisaAdjust291');
  if(!title.includes(menu?'推断设置':'Inference Settings'))throw Error(title);
  if(capture)await capture('inference','[data-linked-lisa]');
  await drive('study',()=>document.querySelector('[data-linked-inference] button[type=submit]').click(),'lisaAdjust291');
  const bon=await wait('bonferroni');
  if(bon.summary.cuts.join()!=='570,0'||Math.abs(bon.summary.cutoff-.05/570)>1e-14)throw Error('Bonferroni');
  const adjust=(threshold,correction)=>call('geoda_view_update',{epoch,id,threshold,correction}).then(r=>r.view);
  const fdr=await adjust(.05,'fdr');
  if(fdr.summary.correction!=='fdr'||fdr.summary.cutoff!==bon.summary.cutoff||fdr.version<=bon.version)throw Error('same limit');
  const noop=await adjust(.05,'fdr');
  if(noop.version!==fdr.version)throw Error('unneeded refresh');
  const alpha=await adjust(.01,'alpha');
  if(alpha.summary.cuts.join()!=='526,35,9'||alpha.summary.permutations!==999)throw Error('alpha');
  return {title,bonferroni:bon.summary.cutoff,fdr:fdr.summary.cutoff,cuts:alpha.summary.cuts};
}
module.exports={lisaAdjust};
