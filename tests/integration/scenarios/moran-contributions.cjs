const {inspectMoranInference}=require('../moran-inference-ui.cjs');
async function inspectMoranSigns(task){
  const root=()=>document.querySelector('[data-study=moran]');
  const q=s=>root()?.querySelector(s);
  const tick=()=>new Promise(resolve=>setTimeout(resolve,22));
  async function wait(fn){
    for(let i=0;i<500;i++){
      if(q('[role=alert]'))throw Error(q('[role=alert]').innerText);
      if(fn())return;
      await tick();
    }
    throw Error(task+' '+fn+' '+root()?.innerText.slice(-154));
  }
  const change=async s=>{q(s).click();await tick();};
  if(task==='all'){
    const details=q('[data-signs122]');
    if(!details.open)await change('[data-signs122] summary');
    details.scrollIntoView({block:'center'});
    return [...root().querySelectorAll('[data-row122]')].map(e=>JSON.parse(e.dataset.row122));
  }
  if(task==='same')await change('[data-mask122="3"]');
  if(task==='opposite')await change('[data-mask122="12"]');
  if(task==='from')await change('[data-pair122="3"]');
  if(['from','to'].includes(task)){
    const el=q('[aria-label="Linked endpoints"]');
    el.value=task;el.dispatchEvent(new Event('change',{bubbles:true}));await tick();
  }
  const n=+q('[data-count122]').dataset.count122,rev=root().dataset.revision;
  await change('[data-count122]');
  await wait(()=>root().dataset.revision!==rev&&+root().dataset.count===n);
  return {n,totals:JSON.parse(q('[data-sum122]').dataset.sum122)};
}
async function visitMoranContributions(h){
  await h.load('ChicagoCCA',77);
  await h.open('moran','Space');
  const out={passed:true};
  for(const w of ['queen','rook']){
    const global=await h.study(inspectMoranInference,w);
    const all=await h.study(inspectMoranSigns,'all');
    out[w]={global,all};
    for(const mode of ['same','opposite','from','to']){
      const entry=await h.study(inspectMoranSigns,mode);
      out[w][mode]={...entry,keys:await h.selected(entry.n)};
      if(mode===(w==='queen'?'opposite':'from'))await h.capture(w+'-signs');
    }
  }
  await h.close();
  return out;
}
module.exports={visitMoranContributions};