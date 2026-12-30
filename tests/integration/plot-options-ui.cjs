const {exerciseBoxPlot}=require('./distribution.cjs');

async function exercisePlotOptions(kind){
  const root=()=>document.querySelector('[data-study="'+kind+'"]');
  const q=s=>root()?.querySelector(s);
  const all=s=>Array.from(root().querySelectorAll(s));
  const tick=()=>new Promise(r=>setTimeout(r,24));
  async function wait(test,label){
    for(let t=0;t<600;t++){
      if(q('[role=alert]'))throw Error(q('[role=alert]').textContent);
      if(test())return;
      await tick();
    }
    throw Error(kind+' '+label+' '+root()?.innerText.slice(-300));
  }
  async function click(s){
    await wait(()=>q(s)&&!q(s).disabled,s);
    q(s).click();await tick();
  }
  async function set(s,v){
    await wait(()=>q(s)?.matches(':enabled'),s);
    const el=q(s);
    Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el),'value').set.call(el,v);
    el.dispatchEvent(new Event(el.tagName==='SELECT'?'change':'input',{bubbles:true}));
    await tick();
    if(q(s).value!==v)throw Error(s+' did not change to '+v);
  }
  const canvas='canvas[data-layer=fallback]';
  const draw=()=>q('.m20[aria-busy=false]')&&q(canvas);
  async function counts(s,expected){
    const read=()=>all(s).map(e=>+e.dataset.count);
    await wait(()=>draw()&&read().join()===expected.join(),s+' counts '+expected);
    return read();
  }
  async function linked(n){
    await wait(()=>+root()?.dataset.count===n&&+q(canvas)?.dataset.selected===n,'linked '+n);
    return n;
  }
  function context(){
    q(canvas).dispatchEvent(new MouseEvent('contextmenu',{button:2,bubbles:true,cancelable:true}));
  }
  if(kind==='box'){
    context();
    for(const [id,v] of [['display','4'],['axes','3']]){
      await click('[data-submenu=View]');
      await click('[data-precision='+id+']');
      await set('input[name=digits]',v);
      if(!q('input[name=fixedPoint]').checked)await click('input[name=fixedPoint]');
      await click('.plot-settings button[type=submit]');
      context();
    }
    await click('[data-submenu=View]');
    const find=label=>all('.lisa-actions label').find(e=>e.textContent===label)?.querySelector('input');
    const mean=JSON.parse(root().dataset.numbers).summary.mean.toFixed(4);
    const check=()=>q('[data-box-stat=Mean]')?.textContent===mean;
    await wait(check,'precision');
    find('Display Statistics').click();await wait(()=>!check(),'hide statistics');
    find('Display Statistics').click();await wait(check,'restore statistics');
    const initial=find('Show Vertical Axis').checked;
    find('Show Vertical Axis').click();await wait(()=>find('Show Vertical Axis').checked!==initial,'axis toggle');
    await click('[data-distribution-options]');
    return {mean,selected:await linked(5)};
  }
  if(kind==='bubble'||kind==='3d'){
      for(const [i,v] of ['peduc_20','pserv_20','pepov_20'].entries())await set('[data-variable="'+i+'"]',v);
    }
  if(kind==='conditional')for(const [i,v] of ['pch12','ALTID','peduc_20','pfood_20'].entries())
    await set('[data-variable="'+i+'"]',v);
  if(kind==='pcp')await wait(()=>q('[data-pcp-list="0"]'),'PCP variable list');
  if(kind==='pcp')for(const field of ['peduc_20','pserv_20','pepov_20','pss_20']){
      const option=Array.from(q('[data-pcp-list="0"]').options).find(o=>o.value===field);
      option.dispatchEvent(new MouseEvent('dblclick',{bubbles:true}));
      await wait(()=>Array.from(q('[data-pcp-list="1"]').options).some(o=>o.value===field),field);
    }
  await click('[data-variables40][open] [data-variable-ok]');
  await wait(draw,'drawing');
  if(kind==='bubble'){
    const initial=await counts('[data-multi-class]',[0,90,225,152,82,21]);
    await click('[data-multi-options]');
    await click('[data-adjust-bubble]');
    await set('[data-bubble-scale]','0.25');
    await click('dialog button[type=submit]');
    await click('[data-multi-options]');
    await click('[data-submenu="Classification Themes"]');
    await set('select[aria-label="Classification Themes"]','none');
    await wait(()=>draw()&&!q('[data-multi-class]'),'Themeless');
    context();
    await click('[data-submenu=Color]');
    await set('[data-fill-opacity]','0');
    await click('[data-multi-options]');
    await click('[data-multi-options]');
    await click('[data-submenu=Data]');
    await set('[data-field="1"]','ppov_20');
    await set('[data-field="2"]','');
    await set('[data-field="3"]','Region');
    await click('[data-back]');
    await click('[data-submenu="Classification Themes"]');
    await set('select[aria-label="Classification Themes"]','unique');
    const regions=await counts('[data-multi-class]',[45,50,41,155,20,68,70,121]);
    await click('[data-multi-class="7"]');
    return {initial,regions,selected:await linked(121)};
  }
  if(kind==='3d'){
    await click('[data-empty-space]');
    await wait(()=>all('[data-nearest]').length===3,'1D to 3D');
    const pairs=all('[data-nearest]').map(e=>e.title);
    await click('[data-nearest="3"]');
    await linked(2);
    if(pairs[2].split(' ↔ ').sort().join()!=='20156,20405')throw Error('Nearest pair '+pairs);
    await click('[data-cube-page="1"]');
    await set('[aria-label="Rendering quality"]','2');
    await set('[aria-label="Point radius"]','6');
    await set('[aria-label="Line width"]','2');
    await click('[data-cube-page="0"]');
    await click('[data-project="2"]');
    await set('[aria-label="Zoom"]','1.5');
    await click('[data-cube-select]');
    for(let j=0;j<3;j++)await set('[data-cube-axis="size'+j+'"]','0.2');
    await wait(()=>q('.cube165[data-editing=false]'),'3D box gesture');
    const center=await linked(3);
    await set('[data-cube-axis="size0"]','0.4');
    return {pairs,center,selected:await linked(9)};
  }
  if(kind==='pcp'){
    context();await click('[data-pcp-standard]');await click('[data-multi-options]');
    const outliers=await counts('[data-pcp-outliers]',[11,14,19,0,0,21,30,0]);
    q('[data-handle="2"]').dispatchEvent(new KeyboardEvent('keydown',{key:'ArrowUp',bubbles:true}));
    await wait(()=>draw()&&q('[data-field="1"]').value==='pepov_20','axis order');
    await click('[data-pcp-outliers="pepov_20-high"]');
    return {outliers,selected:await linked(21)};
  }
  const initial=await counts('[data-panel]',[0,190,0,0,191,0,0,189,0]);
  await set('[aria-label="Horizontal Bins Breaks"]','unique');
  const unique=await counts('[data-panel]',[109,81,46,145,64,125]);
  await set('[aria-label="Vertical Bins Breaks"]','inline');
  await set('[aria-label="Vertical Bins Breaks custom breaks"]','1000, 2000');
  await click('[aria-label="Apply Vertical Bins Breaks"]');
  const custom=await counts('[data-panel]',[77,56,109,202,33,93]);
  await click('[data-panel="3"]');
  return {initial,unique,custom,selected:await linked(202)};
}
async function visitPlotOptions(h){
  await h.load('Oaxaca',570);
  const r={passed:true};
  for(const [kind,tag] of [['box','boxOptions32'],['bubble','bubble32'],['3d','cube32'],['pcp','pcp32'],['conditional','conditional32']]){
    await h.open(kind==='conditional'?'conditional-scatter':kind,'Explore');
    if(kind==='box')await h.study(exerciseBoxPlot,3);
    const report=await h.study(exercisePlotOptions,kind);
    r[tag]={...report,keys:await h.selected(report.selected)};
    await h.capture(tag);
    await h.close();
  }
  return r;
}
module.exports={visitPlotOptions};
