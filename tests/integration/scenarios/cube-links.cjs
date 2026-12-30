// GeoDa 3D Plot, center sliders 10000 and size sliders 2700 on all axes.
// Counts from the rows of Classic229knn.gwt, excluding selected neighbors.
const classic=require('../../reference/weights-operations.json');
async function cubeLinks({call,toolbar,drive,capture,menu,save,reopen}){
  const epoch=await require('./classic-menus.cjs').sample(toolbar,call,'ChicagoCCA');
  if(menu)await toolbar(()=>localStorage.setItem('geoda-next.language','zh'));
  const wait=async f=>{
    for(let i=0;i<400;i++){const v=await f();if(v)return v;await new Promise(r=>setTimeout(r,25))}
    throw Error(String(f)+' '+JSON.stringify(await current()).slice(-530));
  };
  const state=()=>call('geoda_workspace_state',{});
  const current=async()=> (await state()).windows.find(w=>w.kind==='3d'&&w.ready);
  const fields=['TOT_POP','2000_POP','2010_POP'];
  const ids=[1,14,16,23,28,3,43,49,61,66,71,77];
  const edges=classic.filter(([i])=>ids.includes(i)).flatMap(r=>r[1]);
  const n=new Set(edges.filter(i=>!ids.includes(i))).size;
  await call('geoda_weights',{epoch,action:'create',kind:'knn',k:4,idField:'area_num_1',name:'K4'});
  const {view}=await call('geoda_view_open',{epoch,kind:'3d',fields,brushCenter:[0,0,0],brushSize:[.27,.27,.27],radius:5});
  const id=view.id;
  const selected=await call('geoda_cube_select',{epoch,id,revision:(await state()).revision,mode:'replace'});
  if(selected.matched!==ids.length||selected.selectedCount!==ids.length)throw Error('Selection '+JSON.stringify(selected));
  const confirm=(a,b)=>wait(async()=>{
    const v=await current();
    return v?.summary?.neighborCount===a&&v.summary.connectionCount===b&&v;
  });
  const visible=await confirm(n,edges.length);
  if(visible.options.highlight!=='#ffff00'||visible.options.lineColor!=='#ffffff')throw Error('Classic colors');
  if(capture)await capture('neighbors','.m20[data-explore="3d"]');
  const label=await drive('study',()=>{
    const q=s=>document.querySelector('.m20 '+s),el=q('[data-cube-neighbors]');
    if(!el.checked||!q('[data-cube-lines]').checked)throw Error('Defaults');
    el.click();
    return el.parentElement.innerText;
  },'cubeLinks251');
  const hidden=await confirm(0,0);
  if(!hidden.options.connections||hidden.options.neighbors)throw Error('Lost connection preference');
  if((await state()).revision!==selected.revision)throw Error('Connectivity changed selection');
  await save(wait);
  await toolbar(()=>{document.querySelector('[data-tool=CLOSE]').click();document.querySelector('.close-workspace [value=close]').click()});
  await wait(()=>toolbar(()=>!!document.querySelector('[data-tool=OPEN]:enabled')));
  await reopen();
  await wait(()=>toolbar(()=>!!document.querySelector('[data-tool=TABLE]:enabled')));

  const next=await confirm(0,0);
  if(!next.options.connections||next.options.neighbors)throw Error('Restored checkboxes');
  const version=(await state()).epoch;
  await call('geoda_view_update',{epoch:version,id:next.id,neighbors:true});
  await confirm(n,edges.length);
  await call('geoda_view_update',{epoch:version,id:next.id,connections:false});
  await confirm(n,0);
  await call('geoda_view_update',{epoch:version,id:next.id,dataPoints:false,projectTo:[2],connections:true});
  await confirm(0,0);
  if((await state()).selectedCount!==ids.length)throw Error('Selection after projection');
  return {label,selected:ids.length,neighbors:n,links:edges.length,restored:true};
}
module.exports={cubeLinks};
