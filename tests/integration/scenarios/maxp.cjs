async function maxp({menu,toolbar,call,drive,capture,save,reopen}){
  const wait=async(f,label)=>{
    for(let i=0;i<410;i++){if(await f())return;await new Promise(r=>setTimeout(r,25))}
    throw Error('MAXP: '+(label||f));
  };
  const state=()=>call('geoda_workspace_state',{});
  const epoch=await require('./classic-menus.cjs').sample(toolbar,call,'Ceara');
  if(menu){
    await toolbar(()=>localStorage.setItem('geoda-next.language','zh'));
    menu('Clusters','maxp');
  }else{
    await toolbar(()=>document.querySelector('[data-tool=clusters]').click());
    await wait(()=>toolbar(()=>!!document.querySelector('[data-command=maxp]')));
    await toolbar(()=>document.querySelector('[data-command=maxp]').click());
  }
  await drive('study',async()=>{
    const q=s=>document.querySelector('[data-study=maxp] '+s);
    const wait=async f=>{
      for(let i=0;i<300;i++){if(f())return;await new Promise(r=>setTimeout(r,20))}
      throw Error(String(f)+' '+q('[role=alert]')?.textContent);
    };
    async function set(s,v){
      const el=q(s);Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el),'value').set.call(el,v);el.dispatchEvent(new Event(el.tagName==='INPUT'?'input':'change',{bubbles:true}));
      await wait(()=>q(s).value===v);
    }
    const setting=k=>'[data-setting='+k+']';
    const change=(k,v)=>set(setting(k),String(v));
    const metric=k=>JSON.parse(q('[data-metric='+k+']')?.title||'null');
    await wait(()=>q(setting('search')));
    if(q(setting('k'))||q(setting('starts')).value!=='99'||!q(setting('minSize')).disabled)throw Error('Max-p inputs');
    await change('search','tabu');
    if(q(setting('tabu')).disabled||q(setting('iterations')).value!=='10'||!q(setting('cooling')).disabled)throw Error('Tabu controls');
    await change('search','azp');
    await set('[data-zone-percent]','5');
    if(q(setting('bound')).value!=='422619')throw Error('Five percent');
    await set('[data-zone-percent]','10');
    q('[data-inspect-growth]').click();
    await set('[data-cluster-output]','MX10');
    q('button[type=submit]').click();
    await wait(()=>q('[data-maxp-candidates]')&&metric('regions')===6);
    if(metric('lowerSums').some(x=>x<845238)||q('#hierarchy-field').value!=='MX10')throw Error('Minimum bound');
    q('[data-group="0"]').click();
    await wait(()=>document.querySelectorAll('[data-cluster-map] [data-selected=true]').length===59);
    q('[data-cluster-map]').scrollIntoView({block:'center'});
  },'maxp183');
  const fitted=async()=>(await state()).windows.find(w=>w.kind==='maxp'&&w.ready);
  await wait(fitted);
  const {id,fields,summary:a}=await fitted();
  if(capture)await capture('maxp');
  if(a.constructions!==99||!a.finalists||Math.abs(a.withinSS-818.511651)>.00001)throw Error('Initial max-p '+JSON.stringify(a));
  const options={epoch,kind:'maxp',fields,zoningSearch:'sa',serialSa:true,constructionAttempts:9999,
    boundField:'pop',seed:123456789,cooling:.9,maxIterations:5};
  const {view:b}=await call('geoda_view_open',{...options,bound:422619});
  const {view:c}=await call('geoda_view_update',{epoch,id:b.id,bound:253571});
  for(const [v,k,min,w] of [[b,12,422619,678.970960],[c,19,253571,617.739581]]){
    if(v.summary.regions!==k||v.summary.lowerSums.some(x=>x<min)||v.summary.components.some(x=>x!==1)||
      Math.abs(v.summary.withinSS-w)>.00001||v.options.starts!==9999||!v.options.serialSa)throw Error('Threshold '+min+' '+v.summary.withinSS+' '+v.summary.regions);
  }
  const out=await call('geoda_cluster_save',{epoch,id:c.id,field:'MAXP3'});
  return {ten:a.regions,five:b.summary.regions,three:c.summary.regions,within:[a.withinSS,b.summary.withinSS,c.summary.withinSS],
    min:[a,b.summary,c.summary].map(x=>Math.min(...x.lowerSums)),saved:out.rows};
}
module.exports={maxp};
