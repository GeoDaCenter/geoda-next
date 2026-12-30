async function binaryPeriods({menu,toolbar,call,drive,capture}){
  const epoch=await require('./classic-menus.cjs').sample(toolbar,call,'ChicagoSDOH');
  if(menu)await toolbar(()=>localStorage.setItem('geoda-next.language','zh'));
  const state=()=>call('geoda_workspace_state',{});
  const wait=async f=>{
    for(let i=0;i<420;i++){const v=await f();if(v)return v;await new Promise(r=>setTimeout(r,25))}
    throw Error(String(f));
  };
  // Synthetic groups for eligibility checks, not historical observations.
  const labels=['A','B','C','D'];
  for(const [name,fields] of [['TestX',['CAR','','ChldPvt14','Hisp']],['TestY',['NOCAR','Blk','','CTA']]])
    await call('geoda_time_group',{epoch,name,fields,labels});
  if(menu)await menu('Space','joinBi');
  else{
    await toolbar(()=>document.querySelector('[data-tool=lisa-menu]').click());
    await wait(()=>toolbar(()=>!!document.querySelector('[data-command=joinBi]')));
    await toolbar(()=>document.querySelector('[data-command=joinBi]').click());
  }
  const disabled=await drive('study',async()=>{
    const q=s=>document.querySelector('[data-study=joinBi] '+s);
    const wait=async f=>{
      for(let i=0;i<260;i++){if(f())return;await new Promise(r=>setTimeout(r,25))}
      throw Error(String(f)+' '+q('[role=alert]')?.textContent);
    };
    const set=(el,v)=>{el.value=v;el.dispatchEvent(new Event('change',{bubbles:true}))};
    await wait(()=>q('[data-join-period]'));
    const x=q('#lisa29-variable-0'),y=q('#lisa29-variable-1');
    const a=q('[data-join-period="0"]'),b=q('[data-join-period="1"]');
    set(x,'CAR');await wait(()=>x.value==='CAR');
    set(y,'NOCAR');await wait(()=>y.value==='NOCAR');
    if(!a.options[1].disabled||!a.options[2].disabled||a.options[3].disabled||!b.options[2].disabled)throw Error('Period eligibility');
    set(b,'1');
    await wait(()=>q('[data-join-warning]')?.textContent.includes('167')&&q('#lisa26-run:disabled'));
    set(a,'3');
    await wait(()=>x.value==='Hisp'&&y.value==='Blk'&&!q('[data-join-warning]'));
    q('#swap88').click();
    await wait(()=>a.value==='1'&&b.value==='3'&&x.value==='Blk');
    q('#swap88').click();await wait(()=>a.value==='3'&&b.value==='1');
    set(q('#lisa26-weights'),'@knn');
    await wait(()=>q('#lisa28-epsg')?.value==='3435'&&q('#lisa26-run:enabled'));
    return [a.options[1].textContent,a.options[2].textContent];
  },'binaryPeriods427');
  if(!disabled[0].includes(menu?'占位符':'placeholder')||!disabled[1].includes(menu?'非二元变量':'Not binary'))throw Error(disabled.join());
  if(capture)await capture('binary','[data-join-period]');
  await drive('study',()=>document.querySelector('[data-study=joinBi] #lisa26-run').click(),'binaryPeriods427');
  const bi=await wait(async()=> (await state()).windows.find(w=>w.kind==='joinBi'&&w.ready));
  if(bi.fields.join()!=='Hisp,Blk'||bi.summary.inputLabels.join()!=='TestX (D),TestY (B)'||bi.summary.cuts.join()!=='790,0,1,0')
    throw Error('Bi '+[bi.fields,bi.summary.cuts,bi.summary.inputLabels]);
  const open=async(kind,fields,params={})=>{
    const {view}=await call('geoda_view_open',{epoch,kind,fields,weights:'@knn',neighborCount:6,metric:'euclidean',epsg:3435,...params});
    if(!view.summary.inputLabels?.length)throw Error(kind);
    return view;
  };
  const one=await open('joinLocal',['Hisp']);
  const co=await open('joinCo',['CAR','Blk']);
  const single=await open('quantileLocal',['ChldPvt14'],{quantiles:[{k:5,at:5,field:'QTA'}]});
  const multi=await open('quantileMulti',['ChldPvt14','ChldPvt14'],{noColocation:true,quantiles:[{k:5,at:1,field:'QT1'},{k:5,at:5,field:'QT2'}]});
  if(one.summary.inputLabels[0]!=='TestX (D)'||co.summary.inputLabels.join()!=='TestX (A),TestY (B)'||
    single.summary.inputLabels[0]!=='TestX (C)'||multi.summary.inputLabels.join()!=='TestX (C),TestX (C)')throw Error('Physical column labels');
  await drive('study',async()=>{
    const q=s=>document.querySelector('[data-study=quantileMulti] '+s);
    for(let i=0;i<250&&!q('[data-lisa-results]');i++)await new Promise(r=>setTimeout(r,20));
    const title=q('.lisa-bar h3')?.textContent;
    if(!title?.includes('TestX (C)/1/5')||!title.includes('TestX (C)/5/5'))throw Error(String(title));
  },'binaryPeriods427:quantile');
  return {disabled,join:bi.summary.cuts,one:one.summary.cuts,co:co.summary.cuts,qt:multi.summary.cuts};
}
module.exports={binaryPeriods};
