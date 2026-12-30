// Call once inside a fresh Oaxaca Scatter Plot Matrix (Web or Desktop).
async function exerciseScatterMatrix(){
  const root=()=>document.querySelector('[data-study="matrix"]');
  const q=s=>root()?.querySelector(s);
  const chart=()=>q('canvas[data-layer=fallback]');
  const info=()=>JSON.parse(root()?.dataset.numbers||'null');
  const names=['ppov_20','pfood_20','c_ptot12','ALTID'];
  async function wait(check,label){
    for(let n=0;n<500;n++){
      if(check())return;
      await new Promise(resolve=>setTimeout(resolve,20));
    }
    throw Error('Matrix '+label+' '+root()?.textContent.slice(0,300));
  }
  const button=name=>Array.from(q('.mx-dlg,.lisa-actions:not([hidden])').querySelectorAll('button')).find(el=>el.textContent.trim()===name);
  const change=(el,value)=>{
    const set=Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el),'value').set;
    set.call(el,value);
    el.dispatchEvent(new Event(el.tagName==='SELECT'?'change':'input',{bubbles:true}));
  };
  await wait(()=>q('select[aria-label=Variables]'),'Variables');
  for(const [index,name] of names.entries()){
    const list=q('select[aria-label=Variables]');
    change(list,name);
    await wait(()=>q('button[aria-label="Add variable"]:enabled'),name);
    if(index%2)list.dispatchEvent(new MouseEvent('dblclick',{bubbles:true}));
    else q('button[aria-label="Add variable"]').click();
    await wait(()=>q('select[aria-label=Include]').options.length===index+1,'include '+name);
    if(index>=1)await wait(()=>info()?.names.join()===names.slice(0,index+1).join(),'preview '+name);
  }
  button('Done').click();
  await wait(()=>info()?.pairs.length===12 && !info().standard && !q('.mx-dlg'),'12 slopes');
  const raw=info().pairs;
  if(raw.filter(v=>v.p<.01).length!==10 || raw.filter(v=>v.p>=.05).length!==2)
    throw Error('Expected ten significant slopes');
  chart().dispatchEvent(new MouseEvent('contextmenu',{button:2,bubbles:true,cancelable:true}));
  await wait(()=>q('.lisa-actions:not([hidden])'),'Options');
  q('[data-submenu="Data"]').click();
  button('View Standardized Data').click();
  await wait(()=>info()?.standard,'correlations');
  const pairs=info().pairs;
  for(const {row,col,value} of pairs){
    const reflected=pairs.find(p=>p.col===row&&p.row===col).value;
    if(!(Math.abs(reflected-value)<1e-10))throw Error('Asymmetric correlation');
  }
  q('[data-lisa-trigger]').click();
  await wait(()=>q('.lisa-actions:not([hidden])'),'Options');
  q('[data-submenu="Smoother"]').click();
  await wait(()=>q('[data-back]'),'Smoother');
  q('[data-edit-lowess]').click();
  await wait(()=>q('dialog [name=span]'),'parameters');
  change(q('dialog [name=span]'),'0.6');
  await wait(()=>q('dialog [name=span]').value==='0.6','bandwidth');
  q('dialog button[type=submit]').click();
  await wait(()=>!q('dialog'),'apply LOWESS');
  chart().dispatchEvent(new MouseEvent('contextmenu',{button:2,bubbles:true,cancelable:true}));
  await wait(()=>q('.lisa-actions:not([hidden])'),'View options');
  // The historical linked brush fixture uses eight bins, not the adaptive default.
  change(q('.lisa-actions input[aria-label="Choose Intervals"]'),'8');
  const toggle=name=>Array.from(q('.lisa-actions').querySelectorAll('label')).find(el=>el.textContent.trim()===name)
    .querySelector('input').click();
  for(const option of ['Show Linear Smoother','Show LOWESS Smoother','Display Slope Values','Regimes Regression'])
    toggle(option);
  await wait(()=>info()?.span===.6 && info()?.curves?.length===12 && info().curves.every(n=>n>0) &&
    info().regimes && q('[data-slopes="false"][data-linear="false"]'),'LOWESS');
  window.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape'}));
  await wait(()=>!q('.lisa-actions:not([hidden])'),'Done');
  const chartNode=chart(),rect=chartNode.getBoundingClientRect();
  const [,x,y]=JSON.parse(chartNode.dataset.intervals)[0];
  for(const action of ['down','up']){
    chartNode.dispatchEvent(new PointerEvent('pointer'+action,{pointerId:25,button:0,bubbles:true,
      clientX:rect.left+x,clientY:rect.top+y}));
  }
  await wait(()=>+chartNode.dataset.selected===12 && info().pairs.every(p=>p.marked===12),'regimes');
  return {raw,correlations:pairs,span:info().span,curves:info().curves,selected:+chartNode.dataset.selected};
}
module.exports={exerciseScatterMatrix};
