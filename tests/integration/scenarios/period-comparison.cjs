const {exerciseTimeEditor}=require('../time-groups.cjs');

async function demonstratePeriodComparison(step){
  const prefix=step.startsWith('health')?'[data-study=moranDiff] ':'.pairs23 ';
  const q=s=>document.querySelector(prefix+s),all=s=>Array.from(document.querySelectorAll(prefix+s));
  const tick=()=>new Promise(r=>setTimeout(r,20));
  async function wait(test){
    for(let i=0;i<850;i++){
      if(q('[role=alert]'))throw Error(q('[role=alert]').textContent);
      if(test())return;
      await tick();
    }
    throw Error(step+' waiting for '+test+' '+document.querySelector(prefix)?.textContent.slice(-230));
  }
  async function set(s,v){
    await wait(()=>q(s));
    const el=q(s);
    Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el),'value').set.call(el,String(v));
    el.dispatchEvent(new Event(el.tagName==='SELECT'?'change':'input',{bubbles:true}));
    await tick();
    if(q(s)?.value!==String(v))throw Error(s+' '+v);
  }
  async function click(s){
    await wait(()=>q(s)?.matches(':enabled'));
    q(s).click();await tick();
  }
  async function flag(label,desired){
    const el=all('label').find(e=>e.textContent===label)?.querySelector('input');
    if(!el)throw Error(label);
    if(el.checked!==desired){el.click();await tick()}
  }
  if(step==='health'){
    await set('#moran24-variable-0','p_PHA00');
    await set('#moran24-period-0',2);
    await set('#moran24-period-1',1);
    await click('#moran23-run');
    await click('#periods76');
    await wait(()=>q('.periods76 button[data-bin="0"]'));
    return;
  }
  if(step==='healthSelection'){
    await wait(()=>all('.periods76 path[data-selected=true]').length===14);
    return {periods:[q('.periods76 svg').dataset.panel],means:all('[data-mean76]').map(el=>+el.dataset.mean76),
      differential:+q('[data-moran-i]').dataset.moranI,counts:[all('.periods76 [data-bin]').map(b=>+b.dataset.count)],
      selected:[all('.periods76 path[data-selected=true]').map(p=>+p.dataset.slot)]};
  }
  if(step==='healthPlots'){
    await click('#scatter76');
    await wait(()=>all('[data-z76]').length===2&&all('[data-period76]').every(e=>e.querySelector('canvas')));
    return all('[data-period76]').map(e=>({field:e.dataset.period76,
      i:+e.querySelector('[data-moran-i]').dataset.moranI,p:+e.querySelector('[data-p76]').dataset.p76,
      z:+e.querySelector('[data-z76]').dataset.z76}));
  }
  async function csv(){
    if(window.study)return null;
    const old=URL.createObjectURL,click=HTMLAnchorElement.prototype.click;
    let blob,filename;
    try{
      URL.createObjectURL=b=>{blob=b;return old.call(URL,b)};
      HTMLAnchorElement.prototype.click=function(){filename=this.download};
      q('[data-pair-save=rowsCsv]').click();
    }finally{
      URL.createObjectURL=old;
      HTMLAnchorElement.prototype.click=click;
    }
    const [header,...rows]=(await blob.text()).trim().split(/\r?\n/);
    return {filename,header,count:rows.length,values:(step==='corr'?rows:[0,75,300,6578].map(i=>rows[i])).map(r=>r.split(',').map(Number))};
  }
  await wait(()=>q('.pair-params button[type=submit]'));
  await flag('Max Distance',true);
  await flag('Half of maximum distance',false);
  await set('[aria-label="Distance cutoff"]',150000);
  if(step==='corr')await set('[aria-label="Number of Bins"]',15);
  else await set('[aria-label="Span"]',.5);
  await click('.pair-params button[type=submit]');
  await wait(()=>q('[data-pairs="6579"]'));
  q('svg').dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,cancelable:true}));
  await click('[data-submenu=View]');
  await flag('Show Status Bar',false);
  if(q('article [role=status]'))throw Error('Status remains visible');
  await flag('Show Status Bar',true);
  await wait(()=>q('article [role=status]'));
  if(step==='corr'){
    await flag('Display Statistics',true);
    await set('.lisa-actions [aria-label=Precision]',5);
    await set('.lisa-actions div:not([hidden]) > label:last-of-type select',2);
    const read=()=>({range:+q('[data-range]').dataset.range,curve:JSON.parse(q('[data-lowess76]').dataset.lowess76),
      line:JSON.parse(q('[data-lowess76]').dataset.lowess76).filter(Number.isFinite).length,links:+q('[data-bin="0"]').dataset.linked});
    await click('tbody tr:first-child button');
    await wait(()=>read().links===102);
    const baseline=read();
    await click('[data-back]');await click('[data-edit-smoother]');
    await set('.lowess76 [name=bandwidth]',.6);
    await set('.lowess76 [name=iterations]',2);
    await set('.lowess76 [name=delta]',.12);
    await click('.lowess76 button');
    await wait(()=>!q('.lowess76'));
    return {baseline,edited:read(),first:q('tbody tr td:nth-child(5)').textContent,
      axis:q('.pair-chart g text').textContent,csv:await csv()};
  }
  await flag('Show Data Points',true);
  const mainMenu=async()=>{
    if(q('[data-back]'))await click('[data-back]');
    else if(!q('[data-edit-smoother]'))q('svg').dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,cancelable:true}));
  };
  await mainMenu();await click('[data-submenu="Axis Option"]');
  await flag('Enable User Defined Value Range of Y-Axis',true);
  await set('[aria-label="Y maximum"]',1.5);
  await click('.pair-range button');
  await mainMenu();await click('[data-edit-smoother]');
  await wait(()=>document.activeElement===q('[data-loess] input'));
  await click('[data-loess] button[type=button]');
  q('svg').dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,cancelable:true}));
  await click('[data-submenu=Color]');
  for(const [k,v] of Object.entries({line:'#850c42',points:'#166073',background:'#f1f7ff'}))
    await set('.colors76 [name='+k+']',v);
  return {line:q('[data-fit]').getAttribute('stroke'),points:q('svg svg path').getAttribute('stroke'),
    background:q('svg.pair-chart > rect').getAttribute('fill'),top:q('.pair-chart g text').textContent,
    fit:JSON.parse(q('[data-fit]').dataset.fit),linked:+q('[data-highlighted]').dataset.highlighted,csv:await csv()};
}

async function visitPeriodComparison(h){
  await h.load('Oaxaca',570);
  await h.open('timeEditor','Time');
  await h.study(exerciseTimeEditor,['p_PHA']);
  await h.close();
  await h.open('moranDiff','Space');
  await h.study(demonstratePeriodComparison,'health');
  const second=await h.linked('period',async()=>{
    let picked=false;
    for(let i=0;i<600;i++){
      const panel=document.querySelector('[data-study=mapOutput] .stat-panel');
      const bin=panel?.querySelector('[data-bin="0"]');
      if(bin&&!picked){
        if(+bin.dataset.count!==14)throw Error('Lower outliers');
        bin.click();picked=true;
      }
      if(+bin?.dataset.active===14)return {periods:panel.querySelector('svg').dataset.panel,
        counts:Array.from(panel.querySelectorAll('[data-bin]'),b=>+b.dataset.count),
        selected:Array.from(panel.querySelectorAll('path[data-selected=true]'),p=>+p.dataset.slot)};
      await new Promise(done=>setTimeout(done,20));
    }
    throw Error('Missing period map selection');
  });
  const health=await h.study(demonstratePeriodComparison,'healthSelection');
  for(const k of ['periods','counts','selected'])health[k].push(second[k]);
  health.keys=await h.selected(14);
  await h.capture('health');
  health.plots=await h.study(demonstratePeriodComparison,'healthPlots');
  health.kept=await h.selected(14);
  await h.capture('plots');
  await h.close();
  await h.load('ItalyBanks',261);
  await h.open('spatialCorrelogram','Space');
  async function rows(step){
    const result=await h.study(demonstratePeriodComparison,step);
    if(!h.pairFile)return result;
    const {filename,csv}=await h.pairFile(()=>h.study(()=>document.querySelector('[data-pair-save=rowsCsv]').click()));
    const [header,...lines]=csv.trim().split(/\r?\n/);
    result.csv={filename,header,count:lines.length,values:(step==='corr'?lines:[0,75,300,6578].map(i=>lines[i])).map(r=>r.split(',').map(Number))};
    return result;
  }
  const corr=await rows('corr');
  corr.keys=await h.selected(102);
  await h.capture('correlation');
  await h.close();
  await h.open('distanceScatter','Space');
  const distance=await rows('distance');
  distance.keys=await h.selected(102);
  await h.capture('distance');
  await h.close();
  return {passed:true,health,corr,distance};
}
module.exports={visitPeriodComparison};
