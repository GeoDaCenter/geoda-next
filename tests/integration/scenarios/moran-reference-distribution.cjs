async function reference({call,toolbar,menu,drive,capture}){
  const epoch=await require('./classic-menus.cjs').sample(toolbar,call,'Oaxaca');
  if(menu)await toolbar(()=>localStorage.setItem('geoda-next.language','zh'));
  const state=()=>call('geoda_workspace_state',{});
  const {view}=await call('geoda_view_open',{epoch,kind:'moran',fields:['peduc_20'],seed:123456789,permutations:99});
  const check=(s,count,n)=>{
    const a=s.random,h=a.histogram;
    if(h.counts.length!==n||h.counts.reduce((x,y)=>x+y,0)!==count||h.min!==-1||h.max!==1||
      h.tail!==(a.le<count-a.le?'left':'right')||h.observedBin!==Math.floor((s.i+1)/(2/n))||
      a.p!==(Math.min(a.le,count-a.le)+1)/(count+1))throw Error(JSON.stringify(s));
    return h;
  };
  const h=check(view.summary,99,20);
  if(view.summary.i.toFixed(4)!=='0.5166'||view.summary.random.p!==.01||h.observedBin!==15)throw Error(JSON.stringify(view.summary));
  const info=await drive('study',async()=>{
    const q=s=>document.querySelector('.mor-root '+s);
    const wait=async f=>{for(let i=0;i<300;i++){if(f())return;await new Promise(r=>setTimeout(r,20))}throw Error(String(f))};
    q('#moran23-options').click();await wait(()=>q('#moran23-random'));q('#moran23-random').click();
    await wait(()=>q('[data-zero]'));
    const read=()=>Array.from(document.querySelectorAll('[data-moran-reference] [data-bin]'),r=>+r.dataset.count);
    const counts=read(),observed=q('[data-part=observed]');
    if(!q('[data-moran-p]').innerText.includes('0.010000')||observed.getAttribute('fill')!=='#31a354'||observed.dataset.bin!=='15')
      throw Error('Incorrect reference chart');
    const c=q('#moran23-permutations');
    c.value='499';c.dispatchEvent(new Event('change',{bubbles:true}));
    q('[data-zero]').dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,cancelable:true,clientX:350,clientY:270}));
    await wait(()=>q('[data-rerun-moran]'));
    const label=q('[data-rerun-moran]').innerText;
    q('[data-rerun-moran]').click();
    await wait(()=>read().length===125);
    return {label,counts,rerun:read()};
  },'reference463');
  if(info.counts.join()!==h.counts.join()||info.label!==(menu?'运行':'Run'))throw Error(JSON.stringify(info));
  const latest=(await state()).windows.find(w=>w.id===view.id).summary;
  if(latest.i!==view.summary.i||check(latest,499,125).counts.join()!==info.rerun.join())throw Error('Run differs');
  if(capture)await capture('distribution','[data-moran-reference]');
  await call('geoda_view_close',{epoch,id:view.id});
  const {view:b}=await call('geoda_view_open',{epoch,kind:'moranBi',fields:['p_PHA20','p_PHA10'],permutations:999,seed:123456789});
  const second=check(b.summary,999,250);
  if(second.tail!=='left'||b.summary.random.p!==.363)throw Error(JSON.stringify(b.summary));
  const parts=await drive('study',async()=>{
    const q=s=>document.querySelectorAll('.mor-root '+s);
    const wait=async f=>{for(let i=0;i<300;i++){if(f())return;await new Promise(r=>setTimeout(r,20))}throw Error(String(f))};
    Array.from(q('#moran23-options')).at(-1).click();
    await wait(()=>q('#moran23-random').length);Array.from(q('#moran23-random')).at(-1).click();
    await wait(()=>Array.from(q('[data-moran-reference]')).some(ref=>ref.querySelectorAll('[data-bin]').length===250));
    const ref=Array.from(q('[data-moran-reference]')).find(r=>r.querySelectorAll('[data-bin]').length===250);
    return Array.from(ref.querySelectorAll('[data-bin]'),r=>r.dataset.part);
  },'reference463');
  if(parts.some((p,i)=>p!==(i<second.observedBin?'tail':i>second.observedBin?'body':'observed')))throw Error(parts.join());
  if(capture)await capture('left','[data-moran-reference]');
  return {observed:view.summary.i,bins:[h.counts.length,info.rerun.length,parts.length],tails:[h.tail,second.tail]};
}
module.exports={reference};
