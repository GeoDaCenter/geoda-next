const {exerciseTimeEditor}=require('../time-groups.cjs');
const {selectionAction}=require('../drive-selection.cjs');

async function inspectAveragesPanel(mode){
  const root=()=>document.querySelector('[data-study=averages]');
  const q=s=>root()?.querySelector(s);
  const all=s=>Array.from(root()?.querySelectorAll(s)||[]);
  const stats=()=>JSON.parse(root()?.dataset.numbers||'null');
  const tick=()=>new Promise(resolve=>setTimeout(resolve,22));
  const wait=async test=>{
    for(let i=0;i<640;i++){
      if(test())return;
      if(q('.avg20 > [role=alert]'))throw Error(q('.avg20 > [role=alert]').textContent);
      await tick();
    }
    throw Error(mode+' '+test+' '+root()?.innerText.slice(-280));
  };
  async function click(selector){
    await wait(()=>q(selector)?.matches(':enabled'));
    q(selector).click();
    await tick();
  }
  async function change(selector,value){
    const el=q(selector);
    Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el),'value').set.call(el,value);
    el.dispatchEvent(new Event(el.tagName==='SELECT'?'change':'input',{bubbles:true}));
    await tick();
    await wait(()=>q('.avg20[aria-busy=false]')&&el.value===String(value));
  }
  async function file(name,tsv){
    await wait(()=>q('[data-panel116][open]'));
    await change('[data-file116]','../invalid');
    const blocked=q('[data-panel116] button[type=submit]').disabled;
    await change('[data-file116]',name);
    if(tsv)await change('[data-format116]','tsv');
    const header=all('[data-panel116] thead th').map(c=>c.innerText);
    const head=all('[data-panel116] tbody tr').map(r=>Array.from(r.cells,c=>c.innerText));
    const create=URL.createObjectURL,link=HTMLAnchorElement.prototype.click;
    let blob,filename;
    try{
      URL.createObjectURL=b=>{blob=b;return create.call(URL,b)};
      HTMLAnchorElement.prototype.click=function(){filename=this.download};
      await click('[data-panel116] button[type=submit]');
      await wait(()=>!q('[data-panel116]'));
    }finally{URL.createObjectURL=create;HTMLAnchorElement.prototype.click=link;}
    if(!blob||!filename)throw Error('Download was not prepared');
    return {header,head,filename,blocked,contents:await blob.text()};
  }
  await wait(()=>q('.avg20[aria-busy=false]'));
  if(mode==='setup'){
    await change('select[aria-label="Averages variable"]','time:p_PHA');
    await wait(()=>stats()?.dummy?.n===570);
    q('[data-inline-report]').click();
    await click('[data-save116]');
    await click('[data-dummy116]');
    return file('high-altitude',true);
  }
  if(mode==='export')return file('Oaxaca',false);
  if(mode==='report'){
    await click('.av-report header button:last-child');
    return;
  }
  const [first,last]=({before:[0,0],after:[2,2],time:[0,2],did:[0,2],reverse:[2,0],control:[0,2]})[mode];
  const set=async(label,v)=>{
    const selector='select[aria-label="'+label+'"]';
    if(q(selector).value!==String(v))await change(selector,v);
  };
  await set('Comparison groups',mode==='time'?'all':'compare');
  await set('Period 1',first);
  if(mode==='control')await set('Group 1','unselected');
  await set('Period 2',last);
  const interaction=mode==='did'||mode==='reverse';
  await wait(()=>interaction?stats()?.interaction?.n===1140:stats()?.dummy?.n===(mode==='time'?1140:mode==='control'?760:570));
  const {comparison,dummy,interaction:did}=stats();
  await click('aside .av-primary');
  await click('[data-confirm-results]');
  await wait(()=>q('[data-panel116][open]')&&q('.av-report'));
  const terms=all('.av-report tbody tr').map(r=>Array.from(r.cells,c=>c.textContent));
  const values=all('table[aria-label="Group statistics"] tbody tr').map(r=>Array.from(r.cells,c=>c.textContent));
  return {terms,values,title:q('.av-report header b').textContent,comparison,report:dummy||did};
}

async function visitAveragesPanel(h){
  await h.load('Oaxaca',570);
  await h.open('timeEditor','Time');
  const group=await h.study(exerciseTimeEditor,['p_PHA']);
  await h.close();
  await h.table(selectionAction,'button');
  await h.table(selectionAction,'range',{mode:'new',column:'ALTID',min:'1807',max:'2616'});
  const treated=await h.selected(190);
  await h.open('averages','Explore');
  const dummy=await h.study(inspectAveragesPanel,'setup');
  const cases={};
  for(const mode of ['before','after','time','did','reverse','control']){
    const item=await h.study(inspectAveragesPanel,mode);
    if(mode==='did')await h.capture('save-panel');
    item.file=await h.study(inspectAveragesPanel,'export');
    if(mode==='before'||mode==='did'||mode==='control')await h.capture('regimes-'+mode);
    await h.study(inspectAveragesPanel,'report');
    cases[mode]=item;
  }
  const final=await h.selected(190);
  await h.close();
  return {passed:true,group,treated,dummy,cases,final};
}
module.exports={visitAveragesPanel};
