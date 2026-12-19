async function shuffle39(step){
  const q=s=>document.querySelector(s);
  const all=s=>Array.from(document.querySelectorAll(s));
  const pause=()=>new Promise(r=>setTimeout(r,25));
  async function wait(test){
    for(let i=0;i<600;i++){
      const err=q('.tool-error')?.innerText||q('[role=alert]')?.innerText;
      if(err)throw Error(err);
      if(test())return;
      await pause();
    }
    throw Error('Shuffle '+step+' '+test+' '+(q('#tools-ready')||q('[data-study]'))?.innerText.slice(-225));
  }
  async function click(s){await wait(()=>q(s)?.matches(':enabled'));q(s).click();await pause();}
  async function set(s,value){
    await wait(()=>q(s)?.matches(':enabled'));
    const el=q(s);
    Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el),'value').set.call(el,value);
    el.dispatchEvent(new Event(el.tagName==='SELECT'?'change':'input',{bubbles:true}));
    await pause();
    if(q(s).value!==value)throw Error('Could not select '+value);
  }
  if(step==='shuffle'){
    await click('#calculator-toggle');
    await wait(()=>q('#tools-ready[data-ready=true][data-tool=calculate]'));
    await click('#calc-univariate');
    await set('#calc-operation','shuffle');
    await set('#calc-x','INCPERCAP');
    await set('#calc-field','R_INCOME');
    await click('#calc-fixed-shuffle');
    await set('#calc-shuffle-seed','123456789');
    await click('#tools-preview');
    await wait(()=>q('#tools-apply:enabled')&&all('[data-preview] tr').length===77);
    const values=all('[data-preview] tr td:first-of-type').map(c=>+c.textContent);
    if(values.slice(0,5).join()!=='19842,59666,21920,35294,25944')throw Error('Fixed seed '+values);
    await click('#tools-apply');
    await wait(()=>!q('#tools-ready')&&q('#calculator-toggle'));
    return values;
  }
  if(step==='grid'||step==='compare'){
    const names=step==='grid'?['POSITIVE','NEGATIVE']:['INCPERCAP','R_INCOME'];
    const k=step==='grid'?6:8;
    await wait(()=>q('#compare-cells'));
    for(const [i,name] of names.entries()){
      await set('[data-stat-field="'+i+'"]',name);
      await wait(()=>q('[data-panel="'+name+'"]')&&q('#compare-cells'));
    }
    await set('#compare-style',k===6?'sextiles':'octiles');
    await wait(()=>all('[data-cell]').length===k*k);
    const data=names.map(name=>{
      const svg=q('[data-panel="'+name+'"]');
      const list=[...svg.querySelectorAll('[data-slot]')];
      const classes=Array.from({length:step==='grid'?100:77},(_,i)=>+svg.querySelector('[data-slot="'+i+'"]').dataset.class);
      if(list.length<classes.length||classes.some(v=>!(v>=0&&v<k)))throw Error('Map classes');
      return classes;
    });
    const counts=all('[data-cell]').map(el=>+el.dataset.count);
    const same=data[0].filter((v,i)=>v===data[1][i]).length;
    if(k===8&&q('#compare-preserved')?.innerText!=='Same class · '+same+'\nClass counts match')throw Error('Different marginal counts');
    const pick=counts.indexOf(Math.max(...counts));
    const cell=all('[data-cell]')[pick];
    cell.click();
    await wait(()=>+cell.dataset.selected===counts[pick]);
    return {data,counts,same,pick,n:counts[pick]};
  }
  const scores={};
  await set('#moran23-weights','@rook');
  for(const name of ['IID','POSITIVE','NEGATIVE']){
    await set('#moran23-variable',name);
    await click('#moran23-run');
    await wait(()=>q('[data-moran-i]'));
    scores[name]=+q('[data-moran-i]').dataset.moranI;
  }
  return scores;
}
async function visitShuffle39(h){
  await h.load('ChicagoCCA',77);
  const out={passed:true,values:await h.table(shuffle39,'shuffle')};
  for(const step of ['compare','grid']){
    if(step==='grid')await h.load('SpatialGrid',100);
    await h.open('compare','Map');
    const result=await h.study(shuffle39,step);
    out[step]={...result,keys:await h.selected(result.n)};
    await h.capture(step+'-shuffle');
    await h.close();
  }
  await h.open('moran','Space');
  out.scores=await h.study(shuffle39,'moran');
  await h.close();
  return out;
}
module.exports={visitShuffle39};
