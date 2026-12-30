const {repeatLesson}=require('../lesson-session.mts');
const {workspaceCommand}=require('../../../apps/shared/workspaceCommands.ts');

async function switchReplay({call,toolbar,table=toolbar,menu},cycles=0,progress=console.log){
  const count=cycles||2,start=cycles?0:43;
  const state=params=>call('geoda_workspace_state',params||{});
  const wait=async f=>{
    for(let i=0;i<280;i++){const v=await f();if(v)return v;await new Promise(r=>setTimeout(r,22))}
    throw Error(String(f));
  };
  const versions=[];
  const lesson=await repeatLesson({
    async load(name,n,format){
      if(format!=='add'){
        await require('./classic-menus.cjs').sample(toolbar,call,name);
        if(menu)await toolbar(()=>localStorage.setItem('geoda-next.language','zh'));
        await toolbar(()=>document.querySelector('[data-tool=TABLE]').click());
      }else{
        const {epoch,layers}=await call('geoda_layer_add',{epoch:(await state()).epoch,name});
        const {index}=layers.find(l=>l.name===name);
        const s=await state({epoch});
        await call('geoda_layer_activate',{epoch,index,layerId:s.layers[index].layerId});
      }
      if((await state()).rowCount!==n)throw Error('Wrong layer');
    },
    async selected(n){
      const {epoch,revision}=await state();
      const grid=()=>table(()=>{
        const body=document.querySelector('tbody[data-epoch]');
        if(!body||body.closest('table').getAttribute('aria-busy')==='true')return null;
        return {epoch:body.dataset.epoch,revision:body.dataset.rev,
          keys:Array.from(body.querySelectorAll('tr[aria-selected=true]'),r=>r.dataset.key).sort()};
      });
      const fresh=async()=>{const row=await grid();return row?.epoch===epoch&&row.revision===revision&&row.keys};
      const keys=await wait(fresh);
      if(keys.length===n)return keys;
      await table(()=>window.dispatchEvent(new CustomEvent('geoda-selection',{detail:'top'})));
      return wait(async()=>{const k=await fresh();return k?.length===n&&k});
    }
  },async(name,args)=>{
    const value=await call(name,args);
    if(name==='geoda_layer_activate')versions.push([args.epoch,value.epoch,value.name]);
    return value;
  },count,progress,cycles?1000:0,start);
  const selected=Array.from({length:count},(_,i)=>1+(start+i)%9).reduce((a,b)=>a+b,0);
  if(lesson.requests!==8+28*count||lesson.restores!==2*count||lesson.selectedRows!==selected||
     lesson.periods!==3*count||lesson.tableUndos!==count||lesson.rejected!==3*count||
     versions.length!==2*count||versions.some((v,i)=>v[2]!==['Oaxaca','Guerry'][i%2]))
    throw Error(JSON.stringify({lesson,versions}));
  const before=await state();
  const {epoch,revision}=before;
  const {rows}=await call('geoda_table_read',{epoch,fields:['Litercy'],limit:3});
  let current=before;
  // Real reads straddle a same-layer brush. The row count stays the same.
  const live=()=>({epoch,rev:current.revision,theme:{},project:{layers:current.layers}});
  const delayed=await workspaceCommand('geoda_workspace_state',{epoch},{
    state:live,windows:()=>{throw Error('Mixed window versions')},
    query:async()=>{
      const read=await state({epoch,revision});
      const change=await call('geoda_selection',{epoch,revision,keys:rows.map(r=>r.key),mode:'replace'});
      current=await state({epoch,revision:change.revision});
      return read;
    }
  }).then(()=>'',e=>String(e));
  if(!delayed.includes('from '+revision+' to '+current.revision)||current.selectedCount!==3)throw Error(delayed);
  const stale=await state({epoch,revision}).then(()=>'',e=>String(e));
  if(!stale.includes('Stale selection revision'))throw Error('Wrong revision accepted '+stale);
  return {lesson,versions,delayed,keys:current.selectedKeys};
}
module.exports={switchReplay};
