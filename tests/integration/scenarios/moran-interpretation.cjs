const {webTimeGesture}=require('../spatial-regimes-ui.cjs');

async function inspectMoranInterpretation(action,params){
  const kind=action==='scatter'?'SCATTER':'moran';
  const root=()=>document.querySelector('[data-study="'+kind+'"]');
  const q=s=>root()?.querySelector(s);
  const all=s=>Array.from(root()?.querySelectorAll(s)||[]);
  const stats=()=>JSON.parse(root()?.dataset.numbers||'null');
  const pause=()=>new Promise(r=>setTimeout(r,20));
  async function wait(test){
    for(let i=0;i<660;i++){
      if(q('[role=alert]'))throw Error(q('[role=alert]').textContent);
      if(test())return;
      await pause();
    }
    throw Error(action+' '+test+' '+root()?.innerText.slice(-310)+' '+JSON.stringify(stats())?.slice(0,230));
  }
  async function click(s){
    await wait(()=>q(s)?.matches(':enabled'));
    q(s).click();await pause();
  }
  async function set(s,value){
    await wait(()=>q(s)?.matches(':enabled'));
    const el=q(s);
    el.value=value;
    el.dispatchEvent(new Event('change',{bubbles:true}));
    await wait(()=>q(s)?.value===String(value));
    await pause();
  }
  async function run(field,name){
    await set('#moran23-variable',field);
    await set('#moran23-weights',name);
    await click('#moran23-run');
    await wait(()=>stats()?.fields?.[0]===field&&stats()?.name===name&&q('[data-moran-i]'));
  }
  async function menu(){
    q('[data-moran-panel=full] canvas[role=img]').dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,button:2,cancelable:true}));
    await wait(()=>q('.lisa-actions:not([hidden])'));
  }
  if(action==='compare'){
    const [field,name,n,perms]=params;
    await run(field,name);
    await click('#moran23-random');
    await set('#moran23-permutations',perms);
    await click('#moran23-permute');
    await wait(()=>stats()?.random?.permutations===perms&&q('[data-decision72]'));
    const decision=()=>q('[data-decision72]').dataset.decision72;
    if(!n){
      await set('#mor-level','0.001');
      const insufficient=decision();
      await set('#mor-level','0.05');
      await click('#moran23-done');
      return insufficient;
    }
    const status=decision();
    await click('#mor-keep');
    await wait(()=>all('[data-kept72]').length===n);
    q('[data-kept72]').scrollIntoView({block:'nearest'});
    return {i:stats().i,...stats().random,status,
      row:Array.from(all('[data-kept72]')[n-1].cells,c=>c.textContent).slice(0,8)};
  }
  if(action==='done'){await click('#moran23-done');return true;}
  if(action==='regimes'){
    await run('INCPERCAP','Chicago_2020_q');
    await menu();
    await click('[data-submenu=View]');
    await click('#moran23-regimes');
    window.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape'}));
    await wait(()=>q('#moran23-dynamic')?.checked);
    return true;
  }
  if(action==='save'){
    await menu();
    await click('#moran23-save');
    await wait(()=>q('#moran23-apply:enabled'));
    const fields=all('[data-moran-output] input[type=text]:enabled').map(e=>e.value);
    q('#moran23-apply').click();
    return fields;
  }
  if(action==='scatter'){
    await set('select[aria-label="Scatter Plot X"]','MORAN_STD');
    await set('select[aria-label="Scatter Plot Y"]','MORAN_LAG');
    await wait(()=>stats()?.marked===22&&Math.abs(stats()?.full?.slope?.value-.601129)<1e-6&&
      q('[data-chow]')?.textContent.includes('F(2, 73)'));
    const fit=stats();
    return {slopes:[fit.full.slope.value,fit.selected.slope.value,fit.other.slope.value],
      chow:fit.chow,marked:fit.marked,visible:q('[data-chow]').textContent};
  }
  if(action==='static')await click('#moran23-dynamic');
  const dyn=action!=='static';
  await wait(()=>+root().dataset.count===22&&q('[data-cross72]')&&
    Math.abs(stats()?.selected-(dyn ? .006 : .218))<.001&&
    +q('[data-moran-panel=full] canvas[role=img]').dataset.selected===22);
  return {dynamic:q('#moran23-dynamic').checked,selected:stats().selected,other:stats().other,
    cross:+q('[data-cross72]').dataset.cross72,
    boundary:all('[data-boundary72]').map(el=>+el.textContent.split('·')[1]),
    labels:all('[data-moran-i]').map(b=>b.textContent.split(' = ')[0])};
}

async function readMoranTable(fields){
  const q=s=>document.querySelector(s);
  for(let i=0;i<600;i++){
    const cols=fields.map(field=>q('button[data-column="'+field+'"]')?.closest('th').dataset.fieldIndex);
    const tbody=q('tbody[data-epoch]');
    if(cols.every(k=>k!=null)&&tbody?.closest('table').ariaBusy==='false'&&tbody.rows.length===77){
      return Array.from(tbody.rows,row=>[row.dataset.key,row.ariaSelected==='true',
        ...cols.map(k=>+row.querySelector('td[data-cell-index="'+k+'"]').title)]);
    }
    await new Promise(r=>setTimeout(r,20));
  }
  throw Error('Moran coordinates were not saved');
}

// Apply the count- and slope-matched Chicago window inferred in moran-scatter-plot.mjs.
// The textbook does not enumerate the 22 geographic IDs in Figures 13.14–15.
async function visitMoranInterpretation(h){
  await h.load('Chicago72',77,'gdan');
  await h.open('moran','Space');
  const call=(...args)=>h.study(inspectMoranInterpretation,...args);
  const queen='Chicago_2020_q',income='INCPERCAP',knn='Chicago_k8';
  const resolution=await call('compare',[income,queen,0,99]);
  const results=[];
  for(const [field,name] of [[income,queen],[income,knn],['pop_change',queen],['AG',queen]]){
    const item=await call('compare',[field,name,results.length+1,999]);
    results.push(item);
    if(results.length===3)await h.capture('compare-I');
    await call('done');
  }
  await call('regimes');
  const pointer=h.mapPointer||webTimeGesture;
  const mercator=y=>Math.asinh(Math.tan(y*Math.PI/180));
  const location=(x,y)=>[(x+87.9401140825235)/(87.9401140825235-87.52413710389523),
    (mercator(42.023038586147585)-mercator(y))/(mercator(42.023038586147585)-mercator(41.644543121506054))];
  const a=location(-87.73,41.80),b=location(-87.525,41.7063);
  await pointer('down',a);
  await pointer('move',b);
  const preview=await call('preview');
  await pointer('up',b);
  const keys=await h.selected(22);
  const dynamic=await call('dynamic');
  await h.capture('boundary-I');
  const frozen=await call('static');
  const fields=await call('save');
  const table=await h.table(readMoranTable,fields);
  await h.closeAfterSave();
  await h.open('SCATTER','Explore');
  const scatter=await call('scatter');
  scatter.keys=await h.selected(22);
  await h.capture('lag-chow');
  await h.close();
  return {passed:true,resolution,results,preview,dynamic,frozen,keys,fields,table,scatter};
}
module.exports={visitMoranInterpretation};
