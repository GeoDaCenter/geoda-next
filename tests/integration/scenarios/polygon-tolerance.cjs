async function precisionPage(step){
  const q=s=>document.querySelector('.wm22 '+s);
  const wait=async f=>{
    for(let i=0;i<500;i++){
      if(q('[role=alert]')&&!q('[aria-invalid=true]'))throw Error(q('[role=alert]').textContent);
      if(f())return;
      await new Promise(r=>setTimeout(r,25));
    }
    throw Error(String(f)+' '+document.querySelector('.wm22')?.innerText.slice(0,300));
  };
  const click=async s=>{await wait(()=>q(s)?.matches(':enabled'));q(s).click();await new Promise(requestAnimationFrame)};
  const set=async(s,v)=>{
    await wait(()=>q(s)?.matches(':enabled'));
    const el=q(s);
    Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el),'value').set.call(el,v);
    el.dispatchEvent(new Event(el.tagName==='INPUT'?'input':'change',{bubbles:true}));
    await new Promise(requestAnimationFrame);
  };
  if(step.endsWith(':help')){
    await click('#weights22-new');
    await set('#weights22-id','code7');
    if(!q('#weights22-precision:disabled')||q('#weights22-precision').value!=='0')throw Error('Default');
    await click('#weights22-use-precision');
    await wait(()=>q('#weights22-precision-help[open]'));
    const dialog=q('#weights22-precision-help');
    if(!parseFloat(getComputedStyle(dialog).borderRadius)||dialog.scrollWidth>dialog.clientWidth)throw Error('Threshold dialog layout');
    return q('#precision-title').textContent;
  }
  await click('#weights22-precision-help button');
  await set('#weights22-order','2');
  await click('#weights22-lower');
  await set('#weights22-precision','0.0000001');
  await click('#weights22-rook');
  if(!q('#weights22-lower:checked')||+q('#weights22-order').value!==2||+q('#weights22-precision').value!==1e-7)
    throw Error('Lost Queen to Rook settings');
  await click('#weights22-use-precision');
  if(!q('#weights22-precision:disabled')||q('#weights22-precision').value!=='0')throw Error('Reset');
  await click('#weights22-use-precision');
  if(q('#weights22-precision-help'))throw Error('Repeated help');
  for(const bad of ['-1','']){
    await set('#weights22-precision',bad);
    if(!q('#weights22-create:disabled')||!q('#weights22-preview:disabled'))throw Error('Invalid threshold');
  }
  await click('#precision108-suggest');
  const tolerance=()=>+q('[data-precision108]')?.dataset.precision108;
  await wait(()=>q('#precision108-exact:enabled')&&tolerance()>0);
  const suggested=tolerance();
  if(+q('#weights22-precision').value!==suggested)throw Error('Wrong suggestion');
  await click('#precision108-exact');
  await wait(()=>q('#weights22-precision:disabled')&&tolerance()===0);
  if(q('#weights22-use-precision').checked)throw Error('Exact still enabled');
  await click('#weights22-use-precision');
  await set('#weights22-precision','1e-7');
  await set('#weights22-name','Rook393');
  await click('#weights22-create');
  await wait(()=>q('#weights22-active:enabled')?.value==='Rook393'&&q('[data-property=Links]'));
  return {suggested,links:+q('[data-property=Links]').textContent,precision:tolerance()};
}
async function polygonTolerance({call,toolbar,menu,drive,capture}){
  const epoch=await require('./classic-menus.cjs').sample(toolbar,call,'Ceara');
  const weights=opts=>call('geoda_weights',{epoch,...opts});
  if(menu){
    await toolbar(()=>localStorage.setItem('geoda-next.language','zh'));menu('Tools','weights22');
  }else{
    await toolbar(()=>document.querySelector('[data-menu=Tools]').click());
    await toolbar(()=>document.querySelector('[data-command=weights22]').click());
  }
  const step=part=>drive('study',precisionPage,'polygonTolerance393:'+part);
  const title=await step('help');
  if(title!==(menu?'关于精度阈值':'About Precision Threshold'))throw Error(title);
  if(capture)await capture('precision','#weights22-precision-help');
  const ui=await step('create');
  const {precision,epsg}=await weights({action:'precision'});
  if(precision!==ui.suggested||precision<=0||ui.precision!==1e-7||ui.links<=0)throw Error(JSON.stringify({precision,epsg,ui}));
  const spec={kind:'rook',order:2,includeLower:true,idField:'code7',precision:1e-7};
  const info=await weights({action:'inspect',name:'Rook393'});
  if(info.entry.params.order!==2||!info.entry.params.includeLower||info.entry.params.precision!==1e-7)throw Error('Matrix settings');
  const preview=await weights({action:'preview',...spec});
  if(preview.entry.summary.links!==ui.links||JSON.stringify(info.rows)!==JSON.stringify(preview.rows))throw Error('Preview');
  for(const invalid of [{action:'precision',name:'Rook393'},{action:'inspect',precision:0},{action:'preview',kind:'band',threshold:5,precision:0},{action:'preview',kind:'queen',precision:-1}]){
    let blocked=false;
    try{await weights(invalid)}catch{blocked=true}
    if(!blocked)throw Error('Invalid tolerance');
  }
  await weights({action:'create',name:'Queen393',kind:'queen',precision});
  const queen=await weights({action:'inspect',name:'Queen393'});
  if(queen.entry.params.precision!==precision||queen.matches!==184)throw Error('Suggested threshold');
  return {title,...ui,epsg,queen:queen.entry.summary.links};
}
module.exports={polygonTolerance};
