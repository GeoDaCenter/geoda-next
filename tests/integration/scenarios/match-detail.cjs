async function matchDetail({call,toolbar,menu,drive,capture}){
  const start=await require('./classic-menus.cjs').sample(toolbar,call,'ChicagoSDOH');
  if(menu)await toolbar(()=>{localStorage.setItem('geoda-next.language','zh');window.dispatchEvent(new Event('geoda-next.language'))});
  const state=()=>call('geoda_workspace_state',{});
  const wait=async f=>{
    for(let i=0;i<400;i++){
      const r=await f();if(r)return r;
      await new Promise(r=>setTimeout(r,25));
    }
    throw Error(String(f));
  };
  const epoch=start;
  const {view}=await call('geoda_view_open',{epoch,kind:'neighborMatch',fields:['ChldPvt14','EP_CROWD','EP_UNINSUR'],epsg:4326});
  const id=view.id;
  if(view.summary.counts.map(v=>v.n).join()!=='684,99,8')throw Error('Match counts');
  const before=await call('geoda_neighbor_match',{epoch,id,cardinality:2});
  const focal=before.rows[0],detail=await call('geoda_neighbor_match',{epoch,id,key:focal.key});
  if(detail.candidates!==790||detail.rows.length!==10||detail.rows.filter(r=>r.ranks.every(Boolean)).length!==2)throw Error(JSON.stringify(detail));
  await call('geoda_view_update',{epoch,id,selectedFill:'#963853',neighborColor:'#40ceff',selectedOpacity:100});
  const got=await drive('study',async()=>{
    const root=document.querySelector('[data-study=neighborMatch]'),q=s=>root.querySelector(s),all=s=>Array.from(root.querySelectorAll(s));
    const wait=async f=>{
      for(let i=0;i<300;i++){if(f())return;await new Promise(r=>setTimeout(r,20))}
      throw Error(String(f)+' '+q('[role=alert]')?.textContent);
    };
    const style=k=>q('[data-match-style='+k+']');
    await wait(()=>q('.nm-side svg'));
    q('[data-match-card="2"]').click();
    await wait(()=>all('[data-marked=true][fill="#963853"]').length===8);
    q('.nm-side svg').dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,cancelable:true}));
    await wait(()=>q('[data-submenu=Connectivity]')?.offsetWidth);
    q('[data-submenu=Connectivity]').click();
    await wait(()=>style('selectedOpacity')?.offsetWidth);
    if(!style('neighborColor').disabled||style('selectedOpacity').value!=='100')throw Error('Incorrect style state');
    style('neighbors').click();
    await wait(()=>!style('neighborColor').disabled&&q('[fill="#40ceff"]'));
    const count=all('[fill="#40ceff"]').length;
    style('selectedOpacity').closest('label').nextElementSibling.click();
    await wait(()=>all('[data-marked=true][fill="#2ba465"]').length===8);
    q('[data-inspect84]').click();await wait(()=>q('.nm-details84 tbody tr'));
    const sort=all('.nm-details84 th button')[1];
    sort.click();
    await wait(()=>sort.closest('th').getAttribute('aria-sort')==='ascending');
    const rows=all('.nm-details84 tbody tr');
    const ranks=rows.map(row=>Number(row.cells[2].textContent));
    if(ranks.some((v,i)=>i&&v<ranks[i-1]))throw Error('Attribute sorting');
    const first=rows[0];
    first.cells[0].querySelector('button').click();
    await wait(()=>all('[data-marked=true]').length===2);
    return {focal:q('.nm-details84 select').selectedOptions[0].textContent,key:first.cells[0].textContent,
      dist:+first.dataset.dist84,squared:+first.dataset.squared84,count,title:sort.title,links:all('[data-link84]').length};
  },'matchDetail319');
  const row=detail.rows.find(r=>r.key===got.key);
  if(got.focal!==focal.key||got.links!==10||row?.overallRanks[1]!==1||row.geographic!==got.dist||row.squared!==got.squared||
    got.title!==(menu?'按属性距离排名排序':'Sort by attribute rank'))throw Error(JSON.stringify({got,row,focal}));
  const current=await wait(async()=>{const w=(await state()).windows.find(w=>w.id===id);return w?.options.neighbors&&w.options.selectedOpacity===0&&w});
  if(current.options.selectedFill!=='#963853'||(await state()).selectedCount!==2)throw Error('Display settings or pair selection lost');
  if(capture)await capture('detail','[data-study=neighborMatch] .nm-details84');
  return got;
}
module.exports={matchDetail};
