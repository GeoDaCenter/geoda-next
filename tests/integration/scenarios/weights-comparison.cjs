const {readIndicatorFields}=require('./binary-indicators.cjs');

// Repeat the two variable systems with independently chosen neighbor definitions.
async function compareQuantileWeights(kind,step,params){
  const root=()=>document.querySelector('[data-study="'+kind+'"]');
  const q=s=>root()?.querySelector(s);
  const all=s=>Array.from(root()?.querySelectorAll(s)||[]);
  const pause=()=>new Promise(r=>setTimeout(r,22));
  async function wait(test){
    for(let i=0;i<1600;i++){
      if(q('[role=alert]'))throw Error(step+' '+q('[role=alert]').textContent);
      if(test())return;
      await pause();
    }
    throw Error(step+' '+test+' '+root()?.textContent.slice(-175));
  }
  async function click(s){
    await wait(()=>q(s)?.matches(':enabled'));
    q(s).click();await pause();
  }
  async function set(s,v){
    await wait(()=>q(s)?.matches(':enabled'));
    const el=q(s);
    Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el),'value').set.call(el,String(v));
    el.dispatchEvent(new Event(el.tagName==='SELECT'?'change':'input',{bubbles:true}));
    await pause();
    if(q(s)?.value!==String(v))throw Error(s+' '+v);
  }
  const bandCounts=()=>all('[data-lisa-significance]').map(b=>+b.dataset.n);
  const groups=()=>Object.fromEntries(all('[data-select92]').map(b=>[b.dataset.select92,+b.dataset.n]));
  const fields=['ChldPvt14','EP_CROWD','EP_UNINSUR'];
  if(step==='commit'){
    await click('#lisa26-commit');return true;
  }
  if(step==='save'){
    await click('#lisa26-save');
    await wait(()=>q('.lisa-save'));
    return all('.lisa-save input[type=text]').map(el=>el.value);
  }
  if(step==='run'){
    await click('#lisa29-write');
    await set('#lisa26-permutations',99999);
    await set('#lisa26-weights','');
    if(params==='top'){
      await set('#lisa29-variable-0',fields[0]);
      await set('#lisa29-at',5);await set('#lisa29-field','ChildPvt5');
    }else{
      if(params==='outlier')await click('#lisa29-separate');
      for(const [f,at] of params==='outlier'?[[fields[0],1],[fields[0],5]]:fields.map(f=>[f,5])){
        await set('#lisa29-source',f);await set('#lisa29-at',at);await click('#lisa29-add');
      }
    }
    await click('#lisa26-run');
    await wait(()=>bandCounts().length===6);
    const bands=bandCounts();
    await click('#binary88');
    await wait(()=>all('[data-lisa-binary]').length>=2);
    const counts=all('[data-lisa-binary]').map(b=>+b.dataset.n);
    const response={counts,bands};
    await click('#compare-quantile92');
    if(params!=='mixed'){
      await set('#weights92','@knn');
      await set('#comparison92-epsg',3435);
    }
    await click('#compare92');
    await wait(()=>q('[data-select92=other]')&&q('#lisa26-filter:enabled'));
    return {...response,groups:groups(),code:+q('#code92').value,comparisonWeights:q('#weights92').value,
      bonferroni:q('#adjust92').checked,cut:+q('#alpha92').value};
  }
  if(step==='reverse'){
    await click('#swap92');
    await click('#lisa26-run');
    await wait(()=>q('#binary88:enabled')&&bandCounts().length===6);
    return bandCounts();
  }
  if(step==='link'){
    const [key,n,filter]=params;
    if(filter!=null){
      await set('#lisa26-filter',filter);
      await wait(()=>q('#lisa26-filter:enabled')&&groups()[key]===n);
    }
    await click('[data-select92="'+key+'"]');
    await wait(()=>+root().dataset.count===n&&all('[data-marked=true]').length===n);
    return {bands:bandCounts(),groups:groups(),views:all('[data-lisa-map]').map(map=>
      Array.from(map.querySelectorAll('[data-marked=true]'),p=>+p.dataset.slot))};
  }
}
async function visitWeightsComparison(h){
  await h.load('ChicagoSDOH',791);
  const report={passed:true};
  for(const tag of ['top','outlier','mixed']){
    const kind=tag==='top'?'quantileLocal':'quantileMulti';
    await h.open(kind,'Space');
    const ui=(step,params=null)=>h.study(compareQuantileWeights,kind,step,params);
    const r=report[tag]=await ui('run',tag);
    const link=async(key,n,cut=null)=>{
      const state=await ui('link',[key,n,cut]);
      state.views.push(await h.linked('continuous',require('../linked-marks.cjs'),'cluster',state.views[0]));
      return {...state,keys:await h.selected(n)};
    };
    if(tag==='top'){
      r.high=await link('other',101);
      r.shared=await link('both',69);
      await h.capture('upper');
      r.strict=await link('both',62,.01);
      r.lowest=await link('both',3,.00001);
    }else if(tag==='outlier'){
      r.low=await link('q',1);
      await h.capture('outlier');
      r.reverse=await ui('reverse');
    }else{
      r.shared=await link('both',2);
      r.only=await link('only',6);
      await h.capture('geary');
      r.names=await ui('save');
      await ui('commit');
      r.rows=await h.table(readIndicatorFields,r.names);
      r.kept=await h.selected(6);
      await h.closeAfterSave();continue;
    }
    await h.close();
  }
  return report;
}
module.exports={visitWeightsComparison};
