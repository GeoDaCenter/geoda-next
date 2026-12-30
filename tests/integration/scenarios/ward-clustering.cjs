async function ward({menu,toolbar,call,drive,capture}){
  const wait=async(f,label)=>{
    for(let i=0;i<410;i++){if(await f())return;await new Promise(r=>setTimeout(r,25))}
    throw Error('Hierarchy: '+(label||f));
  };
  const state=()=>call('geoda_workspace_state',{});
  const epoch=await require('./classic-menus.cjs').sample(toolbar,call,'ChicagoCCA');
  if(menu){
    await toolbar(()=>localStorage.setItem('geoda-next.language','zh'));
    menu('Clusters','ward');
  }else{
    await toolbar(()=>document.querySelector('[data-tool=clusters]').click());
    await wait(()=>toolbar(()=>!!document.querySelector('[data-command=ward]')));
    await toolbar(()=>document.querySelector('[data-command=ward]').click());
  }
  await drive('study',async()=>{
    const q=s=>document.querySelector('.gdn-models '+s);
    const wait=async f=>{
      for(let i=0;i<300;i++){if(f())return;await new Promise(r=>setTimeout(r,20))}
      throw Error(String(f)+' '+q('article')?.innerText.slice(0,260));
    };
    async function set(s,v){
      const el=q(s);Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el),'value').set.call(el,v);el.dispatchEvent(new Event(el.tagName==='INPUT'?'input':'change',{bubbles:true}));
      await wait(()=>q(s).value===v);
    }
    await wait(()=>q('#hierarchy-linkage'));
    if(!q('[data-hierarchy-publish]').disabled||!q('#hierarchy-distance').disabled||q('#model-k').value!=='2')throw Error('Defaults');
    await set('#hierarchy-linkage','single');
    await wait(()=>!q('#hierarchy-distance').disabled);
    await set('#hierarchy-distance','manhattan');
    await set('#hierarchy-linkage','ward');
    await wait(()=>q('#hierarchy-distance').disabled&&q('#hierarchy-distance').value==='euclidean');
    q('#hierarchy-original').click();
    q('#model-run').click();
    await wait(()=>q('[data-cut="2"]'));
    await set('[data-tree-direction]','top');
    await wait(()=>q('[data-cut]').ariaOrientation==='vertical');
    for(let k=3;k<=5;k++){
      q('[data-cut]').dispatchEvent(new KeyboardEvent('keydown',{key:'ArrowUp',bubbles:true}));
      await wait(()=>+q('#model-k').value===k);
    }
    const leaf=q('[data-leaf]'),box=leaf.getBoundingClientRect();
    if(box.width>=box.height)throw Error('Leaf rotation');
    for(const type of ['pointerdown','pointerup'])leaf.dispatchEvent(new PointerEvent(type,{bubbles:true,clientX:box.x+1,clientY:box.y+2}));
    await wait(()=>q('[data-leaf][fill="#ff681d"]'));
    q('[data-hierarchy-tab=summary]').click();
    await wait(()=>q('.md-metrics').offsetWidth&&!q('.md-tree').getBoundingClientRect().width);
    q('.md-metrics').dispatchEvent(new MouseEvent('contextmenu',{button:2,bubbles:true,cancelable:true}));
    await wait(()=>q('[data-tree-all]')&&q('[data-tree-copy]')&&q('[data-tree-save]'));
    q('[data-tree-all]').click();
    await wait(()=>window.getSelection().toString().includes('INCPERCAP'));
    window.getSelection().removeAllRanges();
    q('[data-hierarchy-tab=map]').click();
    await wait(()=>q('#model-chart').getBoundingClientRect().width>0);
    q('[data-hierarchy-tab=tree]').click();
    await wait(()=>q('.md-tree').getBoundingClientRect().width>0);
    if(q('#hierarchy-save').disabled||q('[data-hierarchy-publish]'))throw Error('Save controls');
    if(window.study&&(!q('[data-result-bar] h3').textContent.includes('层次聚类')||
       q('[data-hierarchy-tab=summary]').textContent!=='摘要'))throw Error('Localization');
    await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
  },'ward175');
  const fitted=async()=>(await state()).windows.find(w=>w.kind==='ward'&&w.ready);
  await wait(async()=> (await fitted())?.options.hierarchyPage==='tree'&&(await fitted()).summary.k===5);
  const {id,summary:a,options:o}=await fitted();
  if(a.merges.length!==76||o.treeOrientation!=='top'||a.counts.join()!=='21,15,15,13,13'||+a.ratio.toFixed(6)!==.644089)throw Error(JSON.stringify(o)+' '+a.ratio);
  if(capture)await capture('ward');
  const {rows}=await call('geoda_cluster_rows',{epoch,id});
  const ratios={ward:a.ratio};
  for(const [linkage,ratio] of Object.entries({single:.120391,complete:.600629,average:.522971})){
    const {view:v}=await call('geoda_view_update',{epoch,id,linkage,legacy_ward:false,treeOrientation:'right',hierarchyPage:'summary'});
    if(+v.summary.ratio.toFixed(6)!==ratio||v.options.hierarchyPage!=='summary')throw Error(linkage+' '+v.summary.ratio);
    ratios[linkage]=v.summary.ratio;
  }
  const {view:last}=await call('geoda_view_update',{epoch,id,linkage:'ward',legacy_ward:true,hierarchyPage:'map',shape:'circle'});
  const out=await call('geoda_cluster_save',{epoch,id,field:'TreeK5'});
  const check=await call('geoda_table_read',{epoch:out.epoch,fields:['TreeK5','CLhc5'],limit:100});
  if(rows.length!==77||rows.some(({cluster},i)=>check.rows[i].values.some(x=>x!==cluster)))throw Error('Ward labels');
  return {ratios,rows:rows.length,merges:a.merges.length,cuts:a.cuts.length,page:last.options.hierarchyPage};
}
module.exports={ward};
