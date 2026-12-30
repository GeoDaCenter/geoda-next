async function inspectLisaBoxPlot(action,key){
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
    await wait(()=>marked('cluster').length===n);
    return marked('cluster');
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
      counts:all('[data-lisa-cluster]').map(b=>+b.dataset.n)};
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
    return marked('cluster');
  }
  if(action==='restore'){
    await click('#close86');
    await wait(()=>!q('.box86')&&q('[data-lisa-map=cluster]'));
    return marked('cluster');
  }
}
async function visitLisaBoxPlot(h){
  await h.load('Oaxaca',570);
  await h.open('lisa26','Space');
  const run=async(action,arg)=>{
    const row=await h.study(inspectLisaBoxPlot,action,arg??null);
    if(row.slots){
      await h.linked('box',require('../linked-marks.cjs'),'box',row.slots);
      row.keys=await h.selected(row.slots.length);
    }
    if(action==='open'||action==='inspect'||action==='close'){
      const classes=await h.linked('box',async closing=>{
        for(let i=0;i<400;i++){
          const box=document.querySelector('[data-linked-lisa] [data-lisa-map=box]');
          if(box&&(!closing||box.querySelector('h3')?.textContent.includes('3.0'))){
            const legend=Array.from(box.querySelectorAll('[data-lisa-box]'));
            if(legend.length){
              if(legend.some(b=>b.getBoundingClientRect().bottom>box.getBoundingClientRect().bottom+1)&&box.clientWidth>485)
                throw Error('Clipped classification legend');
              return legend.map(b=>+b.dataset.n);
            }
          }
          await new Promise(r=>setTimeout(r,20));
        }
        throw Error('Box classification missing');
      },action==='close');
      if(action==='open')row.classes=classes;
    }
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
  const expected=await run('close');
  const before=await h.linked('box',require('../linked-marks.cjs'),'box',expected);
  result.restore={before,after:await run('restore')};
  await h.close();
  return result;
}
module.exports={visitLisaBoxPlot};
