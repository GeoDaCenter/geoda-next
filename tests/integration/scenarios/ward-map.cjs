async function wardMap({call,toolbar,menu,drive,capture}){
  let epoch=await require('./classic-menus.cjs').sample(toolbar,call,'ChicagoCCA');
  if(menu)await toolbar(()=>localStorage.setItem('geoda-next.language','zh'));
  const fields='INCPERCAP Und20 Ov65 Minrty Unemprt Noveh Lt_high Rentocc Rntburd Noeng'.split(' ');
  const state=()=>call('geoda_workspace_state',{});
  async function wait(f){
    for(let i=0;i<450;i++){const value=await f();if(value)return value;await new Promise(r=>setTimeout(r,25))}
    throw Error(String(f)+' '+JSON.stringify((await state()).windows.map(w=>[w.kind,w.ready,w.fields,w.options.k])));
  }
  await call('geoda_view_open',{epoch,kind:'ward',fields,order:'size',legacy_ward:true,k:2});
  const leaves=await drive('study',async()=>{
    const q=s=>document.querySelector('.gdn-models '+s);
    const set=(s,v)=>{
      const el=q(s);Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(el,v);
      el.dispatchEvent(new Event('input',{bubbles:true}));
    };
    for(let i=0;i<300&&!q('[data-cut="2"]');i++)await new Promise(r=>setTimeout(r,20));
    set('#model-k','5');
    for(let i=0;i<300&&!q('[data-cut="5"]');i++)await new Promise(r=>setTimeout(r,20));
    const colors=['#a6cee3','#1f78b4','#b2df8a','#33a02c','#fb9a99'];
    const bins=[];
    for(const leaf of document.querySelectorAll('.md-tree [data-leaf]'))bins[+leaf.dataset.slot]=1+colors.indexOf(leaf.getAttribute('fill'));
    if(bins.length!==77||new Set(bins).size!==5)throw Error(JSON.stringify(bins));
    set('#hierarchy-field','CL269');
    await new Promise(requestAnimationFrame);
    q('#hierarchy-save').click();
    return bins;
  },'wardMap269');
  if(menu)await drive('study',()=>true,'map');
  else await wait(()=>toolbar(()=>!!document.querySelector('[data-panel="CL269"]')));
  const map=await wait(async()=>(await state()).windows.find(w=>w.ready&&w.kind==='mapView'));
  const tree=await wait(async()=>(await state()).windows.find(w=>w.ready&&w.kind==='ward'));
  epoch=(await state()).epoch;
  if(tree.options.hierarchyPage!=='tree'||tree.summary.k!==5||map.options.clusterSource!=='ward'||
    map.summary.maps[0].counts.join()!=='21,15,15,13,13')throw Error(JSON.stringify([tree.options,map.summary]));
  const {rows}=await call('geoda_table_read',{epoch,fields:['CL269','CLhc5'],limit:100});
  if(rows.length!==77||rows.some((r,i)=>r.values.some(v=>v!==leaves[i])))throw Error('Tree vs saved labels');
  const title=await drive('study',()=>document.querySelector('.stat-view h3').textContent,'map');
  if(!title.includes('(5 ')||!title.includes('CL269')||menu&&!title.includes('层次'))throw Error(title);
  if(capture)await capture('ward-map','[data-panel="CL269"]');
  const other=await call('geoda_view_update',{epoch,id:tree.id,k:3});
  const saved=await call('geoda_cluster_save',{epoch,id:tree.id,field:'CL269B',openMap:true});
  const all=(await state()).windows.filter(w=>w.kind==='mapView'&&w.ready);
  if(!saved.mapId||all.length!==2||all.find(w=>w.id===saved.mapId)?.summary.maps[0].counts.join()!==other.view.summary.counts.join()||
      all.find(w=>w.fields[0]==='CL269')?.summary.maps[0].counts.length!==5)throw Error(JSON.stringify(saved));
  return {title,rows:rows.length,counts:map.summary.maps[0].counts,second:other.view.summary.counts};
}
module.exports={wardMap};
