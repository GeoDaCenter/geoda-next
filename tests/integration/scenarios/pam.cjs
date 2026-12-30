async function pam({menu,toolbar,call,drive,capture}){
  const wait=async(f,label)=>{
    for(let i=0;i<410;i++){if(await f())return;await new Promise(r=>setTimeout(r,25))}
    throw Error('K Medoids: '+(label||f));
  };
  const state=()=>call('geoda_workspace_state',{});
  const epoch=await require('./classic-menus.cjs').sample(toolbar,call,'ChicagoSDOH');
  if(menu){
    await toolbar(()=>localStorage.setItem('geoda-next.language','zh'));
    menu('Clusters','pam');
  }else{
    await toolbar(()=>document.querySelector('[data-tool=clusters]').click());
    await wait(()=>toolbar(()=>!!document.querySelector('[data-command=pam]')));
    await toolbar(()=>document.querySelector('[data-command=pam]').click());
  }
  await drive('study',async()=>{
    const q=s=>document.querySelector('.atool '+s);
    const wait=async f=>{
      for(let i=0;i<300;i++){if(f())return;await new Promise(r=>setTimeout(r,20))}
      throw Error(String(f)+' '+q('article')?.innerText.slice(0,260));
    };
    async function set(s,v){
      const el=q(s);Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el),'value').set.call(el,v);el.dispatchEvent(new Event(el.tagName==='INPUT'?'input':'change',{bubbles:true}));
      await wait(()=>q(s).value===v);
    }
    await wait(()=>q('[data-sample-method]'));
    if(window.study&&!q('h2').textContent.includes('中心点'))throw Error('Translation');
    const init=q('[aria-label="Initialization Method"]');
    if(init.value!=='lab'||q('[data-setting=distance]').value!=='manhattan'||q('[aria-label="Input Variables"]').value!=='3435')
      throw Error('Defaults');
    await set('[data-sample-method]','clara');
    await wait(()=>q('[data-samples]')?.value==='10');
    if(q('[data-keep-medoids]').disabled||q('[data-sampling]').value!=='112')throw Error('FastCLARA');
    await set('[data-sample-method]','clarans');
    await wait(()=>q('[data-sampling]').value==='0.025'&&q('[data-keep-medoids]').disabled);
    if(!q('[aria-label="Initialization Method"]').disabled)throw Error('CLARANS init');
    await set('[data-sample-method]','pam');
    await wait(()=>!q('[data-samples]'));
    q('form button[type=submit]').click();
    await wait(()=>q('[data-medoid-row]')&&q('[data-cluster-map]'));
    const rows=Array.from(document.querySelectorAll('[data-medoid-row]'),e=>+e.dataset.medoidRow);
    if(rows.join()!=='275,744,567,315,608,482,335,387')throw Error('Medoids '+rows);
    q('[data-medoid-slot="274"]').click();
    await wait(()=>q('[data-medoid][data-slot="274"][data-selected=true]'));
    q('[data-group="8"]').click();
    await wait(()=>document.querySelectorAll('[data-medoid][data-selected=true]').length===8);
    q('[data-show-clusters]').click();
  },'pam173');
  const fitted=async()=>(await state()).windows.find(w=>w.kind==='pam'&&w.ready);
  await wait(async()=>!!(await fitted()),'Recording');
  if(capture)await capture('pam');
  const a=await fitted(),id=a.id;
  if(a.fields.length||a.options.centroid!==3435||Math.abs(a.summary.distances.betweenRatio-.870416)>1e-6)
    throw Error(JSON.stringify(a).slice(0,400));
  const {view}=await call('geoda_view_open',{epoch,kind:'pam',fields:[],centroid:3435,k:8,shape:'line'});
  if(view.summary.medoids.map(m=>m.row).join()!=='275,744,567,315,608,482,335,387')throw Error('Tool medoids');
  const {view:b}=await call('geoda_view_update',{epoch,id,medoidMethod:'clara'});
  if(b.options.samples!==10||!b.options.keepMedoids||Math.abs(b.summary.cost-584.580830)>1e-6)throw Error('CLARA '+b.summary.cost);
  const {view:c}=await call('geoda_view_update',{epoch,id,medoidMethod:'clarans'});
  if(c.options.samples!==2||Math.abs(c.summary.cost-576.492204)>1e-6)throw Error('CLARANS '+c.summary.cost);
  return {rows:view.summary.medoids.map(m=>m.row),ratio:a.summary.distances.betweenRatio,clara:b.summary.cost,clarans:c.summary.cost};
}
module.exports={pam};
