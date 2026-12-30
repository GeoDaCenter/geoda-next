async function bookLISA({menu,toolbar,call,drive,capture,save,reopen}){
  const wait=async(f,label)=>{
    for(let i=0;i<410;i++){if(await f())return;await new Promise(r=>setTimeout(r,25))}
    throw Error('localMoran: '+(label||f));
  };
  const state=()=>call('geoda_workspace_state',{});
  const epoch=await require('./classic-menus.cjs').sample(toolbar,call,'Oaxaca');
  const kind='lisa26';
  const {view:v}=await call('geoda_view_open',{epoch,kind,fields:['p_PHA10'],permutations:99999,seed:123456789,ranges:6});
  if(v.summary.counts.join()!=='453,42,48,12,15'||v.summary.significant!==117||v.options.significance)throw Error(JSON.stringify(v.summary));
  await drive('study',async()=>{
    const q=s=>document.querySelector('[data-study=lisa26] '+s);
    for(let i=0;i<240&&!q('[data-lisa-cluster="1"][data-n="42"]');i++)await new Promise(r=>setTimeout(r,20));
    await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
    if(q('.lm-canvas svg')?.getBoundingClientRect().height<150||!q('.lm-canvas svg'))throw Error('Missing map');
  },'bookLISA191');
  if(capture)await capture('local-cluster');
  const {id}=v;
  const page=await call('geoda_lisa_map',{epoch,id,map:'cluster',category:1,output:'rows'});
  if(page.matches!==42)throw Error('High-high');
  const png=await call('geoda_lisa_map',{epoch,id,map:'cluster',output:'png'});
  if(png.width!==1600||png.height!==900||!png.base64?.startsWith("iVBORw0KGgo"))throw Error('PNG');
  const result=await call('geoda_lisa_save',{epoch,id,clusterField:'HICL',significanceField:'PRAND'});
  const {rows}=await call('geoda_table_read',{epoch:result.epoch,fields:result.fields,key:page.rows[0].key});
  if(rows[0].values[0]!==1||Math.abs(rows[0].values[1]-page.rows[0].p)>1e-10)throw Error('Read saved values '+JSON.stringify(rows));
  return {significant:v.summary.significant,levels:v.summary.cuts,fields:result.fields,row:rows[0],png:[png.width,png.height]};
}
module.exports={bookLISA};
