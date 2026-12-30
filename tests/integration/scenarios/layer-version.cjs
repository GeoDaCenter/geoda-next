// Hold a real source response at the shared command boundary until the UI and
// the transport have both observed the new layer. No timing-based race loop.
const {workspaceCommand}=require('../../../apps/shared/workspaceCommands.ts');
async function layerVersion({toolbar,call,table=toolbar,menu}){
  const wait=async f=>{
    for(let i=0;i<300;i++){const v=await f();if(v)return v;await new Promise(r=>setTimeout(r,24))}
    throw Error('Layer not ready '+f);
  };
  const state=epoch=>call('geoda_workspace_state',{epoch});
  const first=await require('./classic-menus.cjs').sample(toolbar,call,'Oaxaca');
  if(menu)await toolbar(()=>localStorage.setItem('geoda-next.language','zh'));
  const {rows,revision}=await call('geoda_table_read',{epoch:first,fields:['ppov_20'],limit:3});
  const keys=rows.map(r=>r.key);
  await call('geoda_selection',{epoch:first,revision,mode:'replace',keys});
  await call('geoda_view_open',{epoch:first,kind:'HISTOGRAM',fields:['ppov_20']});
  const added=await call('geoda_layer_add',{epoch:first,name:'Guerry'});
  const start=await wait(async()=>{const s=await state(added.epoch);return s.windows.some(w=>w.kind==='HISTOGRAM'&&w.ready)&&s});
  const activate=async(s,name)=>{
    const {index,layerId}=s.layers.find(l=>l.name===name);
    const next=await call('geoda_layer_activate',{epoch:s.epoch,index,layerId,snapshot:true});
    if(next.workspace.epoch!==next.epoch||next.workspace.layers[index].name!==name||
      !next.workspace.layers[index].active||next.workspace.windows.some(w=>!w.id.startsWith(next.epoch+'/')))
      throw Error('Mixed snapshot '+next.epoch);
    return next.workspace;
  };
  let live=await activate(start,'Guerry');
  if(live.rowCount!==85||live.selectedCount||live.layers.find(l=>l.name==='Oaxaca').selectedCount!==3||
    !live.layers.every(l=>typeof l.visible==='boolean'))throw Error(JSON.stringify(live.layers));
  const old=live.epoch;
  await toolbar(()=>document.querySelector('[data-tool=TABLE]').click());
  const painted=()=>table(()=>{
    const body=document.querySelector('tbody[data-epoch]');
    if(!body)return null;
    return {epoch:body.dataset.epoch,keys:Array.from(body.querySelectorAll('tr[aria-selected=true]'),r=>r.dataset.key)};
  });
  await wait(async()=>(await painted())?.epoch===old);
  let release,received;
  const held=new Promise(r=>release=r),queried=new Promise(r=>received=r);
  const pending=workspaceCommand('geoda_workspace_state',{epoch:old},{
    state:()=>live,windows:()=>{throw Error('Read windows from wrong layer')},
    query:async epoch=>{const response=await state(epoch);received();await held;return response}
  }).then(()=>'',e=>String(e));
  await Promise.race([queried,pending.then(e=>{throw Error(e)})]);
  live=await activate(live,'Oaxaca');
  const next=live.epoch;
  const now=await state(next);
  release();
  const rejected=await pending;
  if(!rejected.includes('read from '+old+' to '+next))throw Error('Delayed query '+rejected);
  let stale=false;
  try{await state(old)}catch(e){stale=/Stale workspace epoch/.test(String(e))}
  if(!stale||now.rowCount!==570||now.selectedKeys.join()!==keys.join()||
    now.layers.find(l=>l.active)?.selectedCount!==3)throw Error('Version guard '+stale+' '+JSON.stringify(now.layers));
  const view=await wait(async()=>(await state(next)).windows.find(w=>w.kind==='HISTOGRAM'&&w.ready));
  if(view.fields[0]!=='ppov_20'||!view.id.startsWith(next+'/'))throw Error(view.id);
  const grid=await wait(async()=>{const p=await painted();return p?.epoch===next&&p.keys.join()===keys.join()&&p});
  return {old,next,grid,view:view.id,rejected,stale};
}
module.exports={layerVersion};
