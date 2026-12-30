async function spectral({menu,toolbar,call,drive,capture}){
  const wait=async(f,label)=>{
    for(let i=0;i<410;i++){if(await f())return;await new Promise(r=>setTimeout(r,25))}
    throw Error('Spectral: '+(label||f));
  };
  const state=()=>call('geoda_workspace_state',{});
  const epoch=await require('./classic-menus.cjs').sample(toolbar,call,'Spirals');
  if(menu){
    await toolbar(()=>localStorage.setItem('geoda-next.language','zh'));
    menu('Clusters','spectral');
  }else{
    await toolbar(()=>document.querySelector('[data-tool=clusters]').click());
    await wait(()=>toolbar(()=>!!document.querySelector('[data-command=spectral]')));
    await toolbar(()=>document.querySelector('[data-command=spectral]').click());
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
    await wait(()=>q('[data-setting=affinity]'));
    const input=k=>q('[data-setting='+k+']');
    if(input('iterations').value!=='300'||input('neighbors').value!=='3'||input('starts').value!=='150'||
      !input('sigma').disabled||input('sigma').value!=='0.707107')throw Error('Defaults');
    await set('[data-setting=affinity]','gaussian');
    await wait(()=>input('neighbors').disabled&&!input('sigma').disabled);
    q('[data-candidate][value=cl]').click();
    await wait(()=>input('sigma').value==='0.57735');
    await set('[data-setting=sigma]','0.08');
    q('[data-candidate][value=cl]').click();
    await wait(()=>!q('[data-candidate][value=cl]').checked);
    if(+input('sigma').value!==.08)throw Error('Manual sigma');
    await set('[data-setting=affinity]','knn');
    await set('[data-graph-focus]','0');
    q('form button[type=submit]').click();
    await wait(()=>q('[data-spectral-ari]')&&q('[data-inspect-degree]'));
    if(+q('[data-spectral-ari]').textContent!==1)throw Error('Wrong spirals');
    q('[data-show-clusters]').click();
    await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
  },'spectral174');
  const fitted=async()=>(await state()).windows.find(w=>w.kind==='spectral'&&w.ready);
  await wait(async()=>!!(await fitted()),'Spectral recipe');
  const {id,summary:a}=await fitted();
  if(a.graphRow.row!==1||a.graphRow.weights.length!==300||a.graphRow.normalized[0]!==1||
     Math.abs(a.ratio-.0408129)>1e-6||a.nonUnique)throw Error('K-NN '+a.ratio);
  if(capture)await capture('spectral');
  const {view:b}=await call('geoda_view_update',{epoch,id,affinity:'mutual',modeSolver:'full'});
  if(!b.summary.nonUnique||b.summary.components!==10||b.summary.isolates!==3)throw Error('Degenerate graph '+b.summary.components+' '+b.summary.isolates);
  const {view:c}=await call('geoda_view_update',{epoch,id,modeSolver:'single',graphRow:0});
  if(c.summary.graphRow||c.options.modeSolver!=='single'||c.summary.counts.join()!=='163,137')throw Error('Mode switch');
  const {view:d}=await call('geoda_view_open',{epoch,kind:'spectral',fields:['x','y'],k:2,affinity:'gaussian'});
  if(d.options.sigma!==.707107||Math.abs(d.summary.ratio-.39069)>.00001)throw Error('Gaussian '+d.summary.ratio);
  return {knn:a.ratio,degree:a.graphRow.degree,mutual:b.summary.ratio,components:b.summary.components,
    single:c.summary.ratio,gaussian:d.summary.ratio};
}
module.exports={spectral};
