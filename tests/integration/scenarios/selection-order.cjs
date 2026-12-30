const {selectionDate}=require('../carjackings.cjs');
const {selectionAction}=require('../drive-selection.cjs');
const {exerciseTableColumns}=require('../table-columns.cjs');
const {readCalculatedFields}=require('./field-calculator.cjs');

async function driveSelectionOrder(step,arg){
  const q=s=>document.querySelector(s);
  const all=s=>Array.from(document.querySelectorAll(s));
  const body=()=>q('tbody[data-epoch]');
  const tick=()=>new Promise(r=>setTimeout(r,18));
  async function wait(test) {
    for(let i=0;i<850;i++) {
      const err=q('.tool-error,#selection-tool [role=alert]');
      if(err)throw Error(err.innerText);
      if(test())return;
      await tick();
    }
    throw Error(step+' '+test+' '+(q('#selection-tool')||q('#tools-ready'))?.innerText.slice(-220));
  }
  async function click(s){
    await wait(()=>q(s)?.matches(':enabled'));
    q(s).scrollIntoView({block:'nearest'});
    q(s).click();await tick();
  }
  async function set(s,v) {
    await wait(()=>q(s)?.matches(':enabled'));
    const el=q(s);
    Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el),'value').set.call(el,v);
    el.dispatchEvent(new Event(el.tagName==='SELECT'?'change':'input',{bubbles:true}));
    await tick();
    if(s!=='#selection-reuse'&&q(s).value!==v)throw Error('Set '+s);
  }
  const settled=()=>body()?.closest('table').ariaBusy==='false';
  const query=()=>JSON.parse(q('[data-last104]')?.dataset.last104||'null');
  if(step==='open'){
    await click('#calculator-toggle');
    return true;
  }
  if(step==='last'){
    await wait(()=>q('#selection-tool[data-ready=true]')&&query()?.total===arg&&settled());
    return query();
  }
  if(step==='reuse'){
    const previous=body().dataset.rev;
    await set('#selection-reuse',arg);
    await wait(()=>q('#selection-tool[data-ready=true]')&&q('#selection-new').checked&&q('#selection-variable').value==='Month'&&
      q('#selection-min').value==='11'&&q('#selection-max').value==='11');
    if(body().dataset.rev!==previous)throw Error('Loading criteria changed the selection');
    await click('#selection-range');
    return true;
  }
  async function page(s){
    const request=body().dataset.request;
    await click(s);
    await wait(()=>settled()&&body().dataset.request!==request);
  }
  if(step==='front'){
    await page('#selection-top');
    if(!q('#selection-tool[data-ready=true]')||q('#reset-sort').ariaPressed!=='true')throw Error('Move Selected to Top');
    const first=Array.from(body().rows,r=>r.dataset.key);
    if(!Array.from(body().rows).every(r=>r.ariaSelected==='true'))throw Error('First page not selected');
    return first;
  }
  if(step==='rank'){
    if(q('#selection-tool'))await click('#selection-close');
    if(arg==='IDRank'){
      await page('#reset-sort');
      await page('[data-column="ID"]');
      await page('[data-column="ID"]');
      await page('#next-page');
      if(q('[data-column="ID"]').closest('th').ariaSort!=='descending'||+body().dataset.start!==100)
        throw Error('Descending ID order on second page');
    }
    await click('#calculator-toggle');
    await wait(()=>q('#tools-ready[data-ready=true]'));
    await set('#calc-field',arg);
    await click('#calc-special');
    async function trial(op){
      await set('#calc-operation',op);
      if(op==='normal'){
        await set('#calc-a','70');
        await set('#calc-b','3');
      }
      await click('#tools-preview');
      await wait(()=>q('#tools-apply:enabled')&&all('[data-preview] tr').length===100);
      return all('[data-preview] tr').map(tr=>[tr.dataset.key,+tr.cells[1].textContent]);
    }
    if(arg==='TopRank'){
      const uniform=await trial('uniform');
      const normal=await trial('normal');
      if(!uniform.every(([,v])=>v>=0&&v<1)||!normal.every(([,v])=>Number.isFinite(v))||
        new Set(uniform.map(r=>r[1])).size<2||new Set(normal.map(r=>r[1])).size<2||
        Math.abs(normal.reduce((s,r)=>s+r[1],0)/100-70)>6)throw Error('Random preview');
    }
    return trial('enumerate');
  }
  if(step==='apply'){
    const prior=q('[data-preview]').dataset.epoch;
    await click('#tools-apply');
    await wait(()=>q('#calculator-toggle')&&settled()&&body().dataset.epoch!==prior);
    return true;
  }
  throw Error(step);
}

async function visitSelectionOrder(h){
  await h.load('Carjackings',1412);
  const task=(...args)=>h.table(driveSelectionOrder,...args);
  const action=(...args)=>h.table(selectionAction,...args);
  const range=(mode,column,value)=>action('range',{mode,column,min:value,max:value});
  async function result(n){return {keys:await h.selected(n),report:await task('last',n)};}
  for(const part of ['Month','Day']){
    await task('open');
    await h.table(selectionDate,part);
  }
  await action('button');
  await range('new','Month','11');
  const november=await result(207);
  await range('sub','Day','21');
  const day=await result(16);
  await h.capture('intersection');
  await task('reuse','1');
  await result(207);
  await range('append','Month','12');
  const union=await result(356);
  union.first=await task('front');
  await h.capture('append');
  await task('reuse','1');
  await result(207);
  await action('invert');
  const complement=await result(1205);
  await action('invert');
  await result(207);
  const grid=await h.table(exerciseTableColumns);
  await action('button');
  await action('indicator',{field:'SELECTED',yes:'1',no:''});
  await action('apply');
  await action('button');
  await action('missing','SELECTED');
  const missing=await result(1205);
  await action('invert');
  const clean=await result(207);
  clean.first=await task('front');
  const top=await task('rank','TopRank');
  await h.capture('enumerate');
  await task('apply');
  const sorted=await task('rank','IDRank');
  await task('apply');
  const saved=await h.table(readCalculatedFields,['Month','Day','SELECTED','TopRank','IDRank'],1412);
  const final=await h.selected(207);
  return {passed:true,november,day,union,complement,grid,missing,clean,top,sorted,saved,final};
}
module.exports={visitSelectionOrder};
