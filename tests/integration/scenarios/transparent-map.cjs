async function transparentMap({call,toolbar,menu}){
  const start=await require('./classic-menus.cjs').sample(toolbar,call,'ChicagoCCA');
  if(menu)await toolbar(()=>{localStorage.setItem('geoda-next.language','zh');window.dispatchEvent(new Event('geoda-next.language'))});
  const {epoch}=await call('geoda_layer_add',{epoch:start,name:'Carjackings'});
  const state=()=>call('geoda_workspace_state',{});
  const change=(index,options)=>call('geoda_map_layer',{index,...options});
  const spatial=async bounds=>call('geoda_spatial_select',{epoch,revision:(await state()).revision,shape:'rectangle',bounds});
  const bounds=[.12,.09,.73,.48];
  const before=await spatial(bounds);
  if(!before.total||before.total>=77)throw Error('Community count '+before.total);
  const transparent=await change(1,{opacity:0});
  if(!transparent.mapSelectable||transparent.mapOpacity!==0)throw Error('Fill transparency blocked selection');
  const all=await spatial([0,0,1,1]);
  if(all.total!==77)throw Error('Targeted points instead of areas '+all.total);
  const hidden=await change(1,{visible:false});
  if(!hidden.mapSelectable||hidden.layers[1].visible)throw Error('Hidden community geometry');
  const after=await spatial(bounds);
  if(!before.selectedKeys?.length||JSON.stringify(before.selectedKeys)!==JSON.stringify(after.selectedKeys))throw Error('Different communities');
  await call('geoda_map_view',{tool:'zoomIn'});
  const zoom=await call('geoda_map_navigate',{tool:'zoomIn',a:[.25,.25],b:[.75,.75]});
  if(zoom.camera[2]!==2)throw Error('Zoom disabled');
  if(!menu)await toolbar(async()=>{
    const q=s=>document.querySelector(s);
    for(let i=0;i<200;i++){
      if(q('#layer-pan:enabled')&&q('.plot.map')?.getAttribute('aria-disabled')==='false')return;
      await new Promise(r=>setTimeout(r,20));
    }
    throw Error('Disabled Web controls');
  });
  const off=await change(0,{visible:false});
  if(off.mapSelectable)throw Error('Blank map selectable');
  let rejected=false;
  try{await spatial([0,0,1,1])}catch{rejected=true}
  if(!rejected||(await state()).selectedCount!==after.total)throw Error('Blank map changed selection');
  await change(0,{visible:true});
  await change(1,{visible:true});
  const restore=await change(1,{opacity:1});
  if(!restore.mapSelectable||restore.mapOpacity!==1)throw Error('Restore');
  return {before:before.total,transparent:all.total,hidden:after.total,rejected};
}
module.exports={transparentMap};
