const {selectMapAxes}=require('./thematic-maps.cjs');

async function openClassificationTable(){
  const q=s=>document.querySelector(s);
  async function wait(fn){
    for(let i=0;i<800;i++){
      if(q('#connect-source [role=alert]'))throw Error(q('#connect-source [role=alert]').textContent);
      if(fn())return;
      await new Promise(resolve=>setTimeout(resolve,25));
    }
    throw Error(String(fn)+' '+document.body.innerText.slice(-230));
  }
  await wait(()=>q('[data-source=Textbook]'));
  q('[data-source=Textbook]').click();
  await wait(()=>q('.lessons74 input'));
  const search=q('.lessons74 input');
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(search,'Ceara102.gda');
  search.dispatchEvent(new Event('input',{bubbles:true}));
  await wait(()=>q('[data-practice74="Ceara102.gda"]'));
  q('[data-practice74="Ceara102.gda"]').click();
  await wait(()=>q('#classic-open:enabled'));
  const name=q('#classic-name').innerText;
  q('#classic-open').click();
  if(!window.geo?.action)await wait(()=>!q('#connect-source')&&q('.gda-legend')?.dataset.method==='custom:IBEU & Services');
  return name;
}
async function compareClassifications(step,n){
  const root=()=>document.querySelector('[data-study=HISTOGRAM]');
  const q=s=>root()?.querySelector(s);
  const cells=()=>[...root().querySelectorAll('button[data-cell114]')];
  const tick=()=>new Promise(resolve=>setTimeout(resolve,20));
  async function wait(fn){
    for(let i=0;i<480;i++){
      if(q('[role=alert]'))throw Error(q('[role=alert]').textContent);
      if(fn())return;
      await tick();
    }
    throw Error(step+' '+fn+' '+root()?.innerText.slice(-320));
  }
  if(step==='start'){
    await wait(()=>q('select[name=setting]'));
    q('select[name=setting]').value='infra';
    q('button[type=submit]').click();
    await wait(()=>q('[data-distribution=infra]'));
    const menu=q('select[aria-label="Histogram Classification"]');
    menu.value='custom:IBEU & Services';
    menu.dispatchEvent(new Event('change',{bubbles:true}));
    await wait(()=>q('[data-compare114]'));
    q('[data-compare114]').click();
    await wait(()=>cells().length===25);
    return {labels:[...root().querySelectorAll('.d114 thead th')].slice(1).map(el=>el.innerText),
      disabled:cells().filter(c=>c.disabled).length,counts:cells().map(b=>+b.dataset.total)};
  }
  const a=step==='cell'?'[data-cell114="2-1"]':'[data-direction114="'+step+'"]';
  q(a).scrollIntoView({block:'nearest'});q(a).click();
  await wait(()=>+root().dataset.count===n&&cells().reduce((s,b)=>s+ +b.dataset.linked,0)===n);
  return cells().map(b=>+b.dataset.linked);
}
async function visitClassificationCrossTab(h){
  const layer=await h.connect(openClassificationTable);
  if(h.imported)await h.imported(184);
  await h.toolbar(selectMapAxes);
  await h.open('HISTOGRAM','Explore');
  const start=await h.study(compareClassifications,'start',0);
  const out={passed:true,layer,start};
  for(const [step,n] of [['cell',74],['0',103],['1',75],['2',6]]){
    out[step]={cells:await h.study(compareClassifications,step,n),keys:await h.selected(n)};
    if(step==='cell'||step==='2')await h.capture(step==='cell'?'class-cross':'higher');
  }
  await h.close();
  return out;
}
module.exports={visitClassificationCrossTab,openClassificationTable};
