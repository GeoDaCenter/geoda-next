// Self-contained so the same function can run in a study frame on either host.
async function exerciseClusterValidation(){
  const root=()=>document.querySelector('[data-study="validity22"]');
  const q=s=>root()?.querySelector(s);
  const count=()=>Number(root()?.dataset.count);
  const marked=()=>Array.from(root().querySelectorAll('[data-regions]'),e=>e.querySelectorAll('[data-selected="true"]').length);
  async function wait(check,label){
    for(let i=0;i<600;i++){
      const error=q('[role=alert]');
      if(error)throw Error(label+' · '+error.textContent);
      if(check())return;
      await new Promise(done=>setTimeout(done,20));
    }
    throw Error('validation '+label+' '+root()?.textContent.slice(0,260));
  }
  async function change(key,value){
    const input=q('[data-regional-setting="'+key+'"]');
    input.value=value;input.dispatchEvent(new Event('change',{bubbles:true}));
    await wait(()=>!q('[data-ari]')&&input.value===value,'choose '+value);
  }
  async function run(expected){
    q('button[type=submit]').click();
    await wait(()=>q('[data-ari]')&&root().querySelectorAll('[data-regions] [data-slot]').length===368,'two maps');
    const ari=+q('[data-ari]').dataset.ari,nid=+q('[data-nid]').dataset.nid;
    if(Math.abs(ari-expected)>.0005||!(nid>0&&nid<1))throw Error('ARI '+ari+' NID '+nid);
    return {ari:+ari.toFixed(6),nid:+nid.toFixed(6)};
  }
  await wait(()=>q('button[type=submit]:enabled')&&root().querySelectorAll('[data-candidate]:checked').length===6,'Ceará variables');
  const classic=await run(.352);
  const row=JSON.parse(q('[data-validity-row="0"]').dataset.detail);
  if(row.fragmentation.n!==9||Math.abs(row.ratio-.405)>.0005)throw Error('Ward fragmentation');
  await change('origin','schc');await change('target','redcap');
  const regional=await run(.910);
  await change('origin','skater');await change('target','kmeans');
  const match=await run(.062);
  const unmatched=+q('[data-unmatched]').dataset.unmatched;
  const sizes=Array.from({length:12},(_,i)=>Number(q('[data-overlap="1-'+i+'"]')?.textContent||0));
  if(unmatched!==143||sizes.join()!=='6,4,11,10,8,1,0,0,0,1,0,0')throw Error('SKATER cluster 2 overlaps');
  q('[data-cluster="0-1"]').click();
  await wait(()=>count()===41&&marked().join()==='41,41','SKATER cluster 2');
  q('[data-mask]').click();
  await wait(()=>q('[data-mask]').ariaPressed==='true'&&root().querySelectorAll('[data-regions] [data-slot][fill="#ffffff"]').length===143,'match map');
  q('[data-overlap="1-2"]').click();
  await wait(()=>count()===11&&marked().join()==='11,11','intersection with K-Means cluster 3');
  return {passed:true,classic,regional,match,unmatched,sizes,selected:count(),painted:marked()};
}
module.exports={exerciseClusterValidation};
