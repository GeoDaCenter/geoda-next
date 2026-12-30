async function inspectNeighborComponents(kind,step,arg){
  const root=()=>document.querySelector('[data-study="'+kind+'"]');
  const q=s=>root()?.querySelector(s);
  const all=s=>Array.from(root()?.querySelectorAll(s)||[]);
  const pause=()=>new Promise(r=>setTimeout(r,25));
  async function wait(test){
    for(let i=0;i<3200;i++){
      const msg=q('[role=alert]')?.innerText;
      if(msg)throw Error(msg);
      if(test())return;
      await pause();
    }
    throw Error(kind+' '+step+' '+test+' '+root()?.innerText.slice(-240));
  }
  const click=async s=>{await wait(()=>q(s)?.matches(':enabled'));q(s).click();await pause()};
  async function set(s,v){
    await wait(()=>q(s)?.matches(':enabled'));
    q(s).value=String(v);
    q(s).dispatchEvent(new Event('change',{bubbles:true}));
    await pause();
    if(q(s)?.value!==String(v))throw Error('Cannot set '+s+' to '+v);
  }
  const counts=()=>all('[data-lisa-cluster]').map(b=>+b.dataset.n);
  const selected=n=>+root()?.dataset.count===n;
  const marked=()=>all('[data-lisa-map=cluster]').map(m=>Array.from(m.querySelectorAll('[data-marked=true]'),e=>+e.dataset.slot));
  if(step==='run'){
    await wait(()=>q('#lisa26-weights')&&q('#lisa28-epsg'));
    if(q('#lisa26-weights').value!=='@knn'||+q('#lisa28-epsg').value!==3435||+q('#lisa28-k').value!==6)throw Error('Chicago weights');
    if(q('#lisa26-next'))await click('#lisa26-next');
    await set('#lisa26-permutations',99999);
    await click('#lisa26-run');
    await wait(()=>q('#lisa26-filter'));
    await set('#lisa26-filter','0.01');
    return counts();
  }
  if(step==='swap'){
    await click('#compare46');
    await set('#lisa46-other','localBi');
    await click('#lisa46-go');
    await wait(()=>q('#lisa46-cross:enabled'));
    await click('#lisa46-cross');
    await wait(()=>q('[data-cross=all-all]'));
    return all('.cross46 tbody tr').map(t=>Array.from(t.querySelectorAll('[data-cross]'),b=>+b.dataset.count));
  }
  if(step==='cell'){
    const [tag,n]=arg,s='[data-cross="'+tag+'"]';
    await click(s);
    await wait(()=>selected(n)&&+q(s).dataset.selected===n);
    return marked();
  }
  if(step==='bound'){
    await set('#lisa26-filter','0.0001');
    const fine=counts();
    await set('#lisa26-filter','0.01');
    await click('#lisa26-inference');
    await click('#lisa26-bonferroni');
    await click('#lisa26-apply');
    await wait(()=>counts()[1]===23);
    const adjusted=counts();
    await click('#lisa26-select');
    await click('#connected54');
    await wait(()=>q('#groups54'));
    return {fine,adjusted};
  }
  if(step==='row'){
    await click('[data-core="599"] button');
    await wait(()=>selected(1));
    return marked()[0];
  }
  if(step==='groups'){
    if(arg==='either'){
      await set('#links54','either');
      await wait(()=>q('#groups54 option')?.dataset.count==='4');
    }
    await set('#groups54',1);
    const n=arg==='either'?4:3;
    await wait(()=>selected(n)&&all('[data-core][aria-selected=true]').length===n);
    const profiles=all('[data-core]').map(t=>[+t.dataset.core,t.querySelector('button').innerText,
        ...Array.from(t.querySelectorAll('[data-profile]'),v=>+v.dataset.profile)]);
    return {marks:marked()[0],profiles,sizes:all('#groups54 option').map(o=>+o.dataset.count)};
  }
}
async function visitNeighborComponents(h){
  await h.load('ChicagoSDOH',791);
  let kind='localBi';
  let firstFrame;
  const ui=async(step,arg=null)=>{
    const result=await h.study(inspectNeighborComponents,kind,step,arg);
    if(step==='cell')result.push(await h.linked('paired',require('../linked-marks.cjs'),'cluster',result[0]));
    if(step==='groups'){
      const hash=await h.parallel(require('../linked-parallel.cjs'),arg==='either'?4:3,true);
      if(firstFrame===hash)throw Error('PCP failed to redraw after group selection');
      firstFrame=hash;
      result.rendered=true;
    }
    if(step==='row')await h.parallel(require('../linked-parallel.cjs'),1);
    return result;
  };
  await h.open(kind,'Space');
  const bi={counts:await ui('run'),cross:await ui('swap'),cells:{}};
  for(const [tag,n] of [['1-1',15],['2-2',74],['3-all',15],['all-3',38]]){
    bi.cells[tag]={marks:await ui('cell',[tag,n]),keys:await h.selected(n)};
    if(tag==='2-2')await h.capture('directions');
  }
  await h.close();
  kind='gearyMulti';
  await h.open(kind,'Space');
  const geary={counts:await ui('run'),...await ui('bound')};
  geary.mutual={...await ui('groups','mutual'),keys:await h.selected(3)};
  await h.capture('profiles');
  geary.record={slots:await ui('row'),keys:await h.selected(1)};
  geary.either={...await ui('groups','either'),keys:await h.selected(4)};
  await h.capture('either');
  return {passed:true,bi,geary};
}
module.exports={visitNeighborComponents};
