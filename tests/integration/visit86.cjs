async function inspect86(action,key){
  const root=()=>document.querySelector('[data-study=lisa26]');
  const q=s=>root()?.querySelector(s);
  const all=s=>Array.from(root()?.querySelectorAll(s)||[]);
  const tick=()=>new Promise(r=>setTimeout(r,20));
  async function wait(check){
    for(let i=0;i<3600;i++){
      if(q('[role=alert]'))throw Error(q('[role=alert]').textContent);
      if(check())return;
      await tick();
    }
    throw Error(action+' '+check+' '+root()?.innerText.slice(-300));
  }
  async function click(s){
    await wait(()=>q(s)?.matches(':enabled'));
    q(s).scrollIntoView({block:'nearest'});q(s).click();await tick();
  }
  async function set(s,v){
    await wait(()=>q(s)?.matches(':enabled'));
    q(s).value=String(v);
    q(s).dispatchEvent(new Event('change',{bubbles:true}));await tick();
    await wait(()=>q(s)?.matches(':enabled')&&q(s).value===String(v));
  }
  const rows=()=>all('[data-site86]').map(r=>r.dataset.site86);
  const status=()=>({quadrant:+q('#pick86').dataset.quadrant,size:+q('#pick86').dataset.size});
  const marked=type=>all('[data-lisa-map='+type+'] [data-marked=true]').map(v=>+v.dataset.slot);
  async function brush(n){
    await wait(()=>marked('box').length===n&&marked('box').join()===marked('cluster').join());
    return marked('box');
  }
  if(action==='open'){
    await set('#lisa26-variable','p_PHA10');
    await click('#lisa26-next');
    await set('#lisa26-permutations',99999);
    await click('#lisa26-run');
    await click('#box86');
    await wait(()=>q('#pick86:enabled'));
    const d=q('.box86').dataset;
    const out={...status(),mean:+d.mean86,median:+d.median86,pool:+d.pool86,
      classes:all('[data-lisa-box]').map(b=>+b.dataset.n),counts:all('[data-lisa-cluster]').map(b=>+b.dataset.n)};
    await click('#pick86');
    return {...out,slots:await brush(out.size)};
  }
  if(action==='quadrant'){
    await set('#quadrant86',key);
    const out=status();
    await click('#pick86');
    return {...out,slots:await brush(out.size)};
  }
  if(action==='gap'){
    await click('#gap86');await click('#pick86');
    return {rows:rows(),slots:await brush(status().size)};
  }
  if(action==='inspect'){
    const sel='[data-site86="'+key+'"]';
    await click(sel+' button');
    const legend=all('[data-lisa-map=box] .lisa-legend button');
    if(!legend.every(b=>b.getBoundingClientRect().bottom<=q('.box86').getBoundingClientRect().top+1)&&
       q('[data-lisa-map=box]').clientWidth>485)throw Error('Clipped classification legend');
    const row=q(sel).dataset;
    return {raw:+row.raw,lag:+row.lag,local:+row.local,p:+row.p,bin:+row.bin,
      counts:row.counts.split(',').map(Number),slots:await brush(1)};
  }
  if(action==='neighbors'){
    const row=q('[data-site86="'+key+'"]').dataset;
    const n=row.counts.split(',').reduce((a,b)=>a+Number(b),0);
    await click('[data-neighbors86="'+key+'"]');
    return {slots:await brush(n)};
  }
  if(action==='close'){
    await set('#hinge86','box30');
    await wait(()=>q('[data-lisa-map=box] h3')?.textContent.includes('3.0'));
    const before=marked('box');
    await click('#close86');
    await wait(()=>!q('.box86')&&q('[data-lisa-map=significance]'));
    return {before,after:marked('cluster')};
  }
}
async function visit86(h){
  await h.load('Oaxaca',570);
  await h.open('lisa26','Space');
  const run=async(action,arg)=>{
    const row=await h.study(inspect86,action,arg??null);
    if(row.slots)row.keys=await h.selected(row.slots.length);
    return row;
  };
  const result={passed:true,high:await run('open'),sites:{}};
  for(const [key,gap] of [['20228',false],['20549',true],['20323',true],['20260',true]]){
    if(key==='20323'){
      await run('gap');
      result.outliers=await run('quadrant',4);
    }else if(gap)result[key==='20549'?'highGap':'outlierGap']=await run('gap');
    const core=await run('inspect',key);
    if(gap)await h.capture('focal'+key);
    const near=await run('neighbors',key);
    result.sites[key]={core,near};
    if(key==='20260')await h.capture('adjacent');
  }
  result.restore=await run('close');
  await h.close();
  return result;
}
module.exports={visit86};
