async function smoothText({call,toolbar,drive,menu,capture}){
  const epoch=await require('./classic-menus.cjs').sample(toolbar,call,'Ceara');
  if(menu)await toolbar(()=>localStorage.setItem('geoda-next.language','zh'));
  const fields=['acu_zik_3q','pop_zikv'];
  const open=async(kind,options={})=>(await call('geoda_view_open',{epoch,kind,fields,rateScale:100000,...options})).view;
  const eb=await open('eb');
  const ui=await drive('study',async()=>{
    const root=document.querySelector('[data-study=eb]'),q=s=>root.querySelector(s);
    const wait=async f=>{
      for(let i=0;i<400;i++){if(f())return;await new Promise(r=>setTimeout(r,25))}
      throw Error(String(f)+' '+root.innerText.slice(-500));
    };
    await wait(()=>q('[data-rate32]'));
    q('[data-rate-comparison] summary').click();
    q('[data-rate32] summary').click();
    const read=()=>JSON.parse(q('[data-rate32-values]').dataset.rate32Values);
    const pick=async (n,base)=>{
      q('[data-rate32-pick="'+n+'"]').click();
      await wait(()=>read().base===base);
      return read();
    };
    const small=await pick(-1,3720),large=await pick(1,2591188);
    q('[data-rate-map]').dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,cancelable:true}));
    await wait(()=>q('[data-rate-context]'));
    q('[data-rate-context]').click();
    await wait(()=>q('dialog.rate-save[open]'));
    const name=q('[data-rate-field]').value;
    q('dialog.rate-save').close();
    q('[data-compare64]').click();
    await wait(()=>q('[data-match64]'));
    q('[data-rate32]').scrollIntoView({block:'start'});
    return {small,large,name,n:q('[data-rate32-values]').rows.length,
      text:['[data-rate-comparison] summary','[data-rate32] summary','[data-bayes64] strong','[data-rate-field]']
        .map(s=>q(s).getAttribute('aria-label')||q(s).textContent)};
  },'smoothText396:eb');
  const expected=menu?['比较原始率与制图率','平滑如何改变率值','贝叶斯法则','新率值字段']:
    ['Compare raw and mapped rates','How smoothing changes a rate','Bayes’ rule','New rate field'];
  if(ui.text.join()!==expected.join()||ui.n!==18||ui.name!=='R_EBS'||ui.small.weight>=ui.large.weight)throw Error(JSON.stringify(ui));
  if(capture)await capture('posterior','[data-rate32][open]');
  const rows=async id=>(await call('geoda_analysis_rows',{epoch,id,limit:100})).rows;
  const rates=await rows(eb.id);
  for(const [i,v] of [[68,ui.small],[58,ui.large]]){
    if(Math.abs(v.posterior*1e5-rates[i].value)>1e-9||Math.abs(v.posterior-v.estimate)>1e-12)throw Error('Posterior mismatch');
  }
  const breaks=[2.5,10.5,33.5];
  await call('geoda_custom_breaks',{epoch,action:'create',field:fields[0],title:'Ceara396',
    breaks,colors:['#ffffd4','#fed98e','#fe9929','#cc4c02']});
  const local=await open('spatialrate',{classification:'custom:Ceara396',referenceRate:'rate'});
  let peer;
  for(let i=0;i<220&&!peer;i++){
    peer=(await call('geoda_workspace_state',{})).windows.find(w=>w.sourceId===local.id&&w.ready&&w.role==='referenceRate');
    if(!peer)await new Promise(r=>setTimeout(r,30));
  }
  if(!peer||peer.id===local.id)throw Error('Missing separate raw rate');
  for(const id of [local.id,peer.id]){
    const data=await rows(id);
    if(data.length!==100||data.some(r=>r.category!==1+breaks.filter(b=>r.value>b).length))throw Error('Breaks '+JSON.stringify(data.slice(0,4)));
  }
  const label=await drive('study',()=>{
    const root=document.querySelector('[data-study=spatialrate]');
    return root.querySelector('[data-pair124]').innerText.slice(0,175);
  },'smoothText396:local');
  if(!label.includes('Ceara396')||!label.includes(menu?'相同断点':'Shared breaks'))throw Error(label);
  return {terms:ui.n,name:ui.name,weights:[ui.small.weight,ui.large.weight],label};
}
module.exports={smoothText};
