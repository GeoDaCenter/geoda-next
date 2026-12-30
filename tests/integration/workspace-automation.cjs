// Both adapters drive the same requests against real running applications.
const {driveCalculator}=require('./scenarios/field-calculator.cjs');
async function workspaceExercise(h,invoke,liveTiles=false){
  let epoch;
  const assert=(v,label)=>{if(!v)throw Error(label)};
  async function call(name,args={},negative=false){
    const payload=name==='workspace_state'?{}:{epoch,...args};
    let response;
    try{response=await invoke('geoda_'+name,payload)}catch(e){
      if(negative&&/stale|closed|invalid|unknown|no such|numeric|already|reference/i.test(e.message))return;
      throw Error(name+' failed: '+e.message);
    }
    if(negative)throw Error('Accepted invalid '+name);
    assert(response?.epoch,'Missing epoch '+name);
    epoch=response.epoch;
    return response;
  }
  const state=()=>call('workspace_state');
  await h.load('Oaxaca',570);
  const initial=await state();
  assert(initial.rowCount===570&&initial.numeric.includes('p_CAR00')&&!initial.windows.length,'Workspace metadata');
  const fields=['p_CAR00','p_CAR10','p_CAR20'];
  const labels=['2000','2010','2020'];
  const group=await call('time_group',{name:'Cars',fields,labels});
  assert(group.time.groups[0].fields.join()===fields.join(),'Group');
  const open=async(kind,fields,options={})=>(await call('view_open',{kind,fields,...options})).view;
  const base=await open('mapView',[fields[0]],{preset:'gold'});
  const moving=await open('mapView',[fields[0]],{sync:true,reference:fields[0]});
  assert(base.id!==moving.id,'Duplicate ids');
  const update=async(id,args)=>(await call('view_update',{id,...args})).view;
  const seek=await call('time_seek',{index:2});
  const at=id=>seek.windows.find(w=>w.id===id);
  assert(at(base.id).fields[0]===fields[0]&&at(moving.id).fields[0]===fields[2],'Axis independence');
  const counts=at(moving.id).summary.maps[0].counts;
  assert(counts.join()==='3,18,49,105,395','Fixed counts '+counts);
  const second=await update(base.id,{fields:[fields[1]],style:'geoequal',showSettings:false});
  assert(second.id===base.id&&second.fields[0]===fields[1]&&second.options.style==='geoequal'&&second.options.showSettings===false,'Targeted map');
  await call('view_update',{id:base.id,fields:['absent']},true);
  await call('view_update',{id:base.id,basemap:'dark'},true);
  await call('view_update',{id:base.id,basemap:'maplibre'},true);
  const regional=await update(base.id,{basemap:'atlas',transparency:42,labels:false});
  assert(regional.summary.background==='offline'&&regional.options.basemap==='atlas'&&!regional.options.labels&&
    regional.options.transparency===42&&regional.summary.maps[0].counts.join()===second.summary.maps[0].counts.join(),'Map background');
  if(liveTiles){
    await update(base.id,{basemap:'positron',online:true});
    const until=Date.now()+25000;
    let view;
    do{
      await new Promise(r=>setTimeout(r,350));
      view=(await state()).windows.find(w=>w.id===base.id);
    }while(view.summary.background!=='online'&&Date.now()<until);
    assert(view.summary.background==='online','Independent map tiles unavailable');
    const offline=await update(base.id,{online:false});
    assert(offline.summary.background==='offline'&&offline.options.basemap==='positron','Pause map tiles');
  }
  const other=(await state()).windows.find(w=>w.id===moving.id);
  assert(other.options.basemap==='none','Background leaked across maps');
  const close=id=>call('view_close',{id});
  await close(base.id);
  await call('view_update',{id:base.id,fields:[fields[0]]},true);
  const only=await state();
  assert(only.windows.length===1&&only.windows[0].id===moving.id,'Wrong window closed');
  await h.load('Guerry',85,'add');
  const switched=await state();
  assert(switched.layers.length===2&&switched.layers[1].active&&!switched.windows.length,'New layer inherited old plots');
  const guerry=await open('matrix',['Crm_prs','Crm_prp','Litercy']);
  const activate=async i=>call('layer_activate',{index:i,layerId:(await state()).layers[i].layerId});
  await call('layer_activate',{index:0,layerId:switched.layers[1].layerId},true);
  async function restore(i,prior){
    await activate(i);
    for(let n=0;n<80;n++){
      const s=await state();
      if(s.layers[i].active&&s.windows.length===1&&s.windows[0].ready){
        const v=s.windows[0];
        assert(v.kind===prior.kind&&v.id!==prior.id&&v.fields.join()===prior.fields.join(),'Restored wrong plot');
        return v;
      }
      await new Promise(r=>setTimeout(r,50));
    }
    throw Error('Layer did not restore its saved window');
  }
  const back=await restore(0,at(moving.id));
  await call('view_close',{id:moving.id},true);
  await call('layer_activate',{index:1,layerId:switched.layers[1].layerId},true);
  assert(back.summary.maps[0].counts.join()===counts.join(),'Layer lost fixed map breaks');
  await restore(1,guerry);
  const final=await restore(0,back);
  await close(final.id);
  const mx=await open('matrix',fields,{standard:true});
  assert(mx.summary.fitted===6&&mx.options.standard,'Matrix fits '+JSON.stringify(mx));
  const reversed=await update(mx.id,{fields:fields.slice().reverse(),lowess:true,span:.4});
  assert(reversed.fields[0]===fields[2]&&reversed.summary.curves===6&&reversed.options.span===.4,'Matrix smoothing');
  await call('view_update',{id:mx.id,fields:[fields[1],fields[1]]},true);
  const scatter=await open('conditional',[...fields,'p_PJOB00']);
  assert(scatter.summary.counts.length===9&&scatter.summary.counts.reduce((a,b)=>a+b,0)===570,'Conditional scatter');
  const grid=await update(scatter.id,{fields,facet:'map',theme:'inline',colorCuts:[10,20]});
  assert(grid.summary.counts.join()===scatter.summary.counts.join()&&grid.options.colorCuts.join()==='10,20','Panel membership');
  await call('view_update',{id:grid.id,colorCuts:[20,10]},true);
  const one=await update(grid.id,{fields:fields.slice(1),hm:'none',facet:'box'});
  assert(one.summary.cols===1&&one.summary.rows===3,'Single axis');
  await close(grid.id);
  await close(mx.id);
  const bubbles=await open('bubble',fields,{colorField:'p_PJOB00',theme:'inline',colorCuts:[10,20],scale:.75,opacity:.35});
  assert(bubbles.summary.n===570&&bubbles.summary.counts.length===3&&bubbles.options.colorField==='p_PJOB00','Bubble color');
  const constant=await update(bubbles.id,{fields:fields.slice(0,2),scale:1.25});
  assert(constant.fields.length===2&&constant.options.colorField==='p_PJOB00'&&constant.options.opacity===.35,'Constant bubble radius');
  const lines=await open('pcp',fields,{standard:true,showStats:false,digits:0,theme:'geoquantile',k:4});
  const reordered=await update(lines.id,{fields:fields.slice().reverse()});
  assert(reordered.fields[0]===fields[2]&&reordered.options.colorField===fields[0]&&reordered.options.digits===0&&
    !reordered.options.showStats&&reordered.summary.counts.length===4,'Parallel axes');
  const priorRows=(await state()).selectedKeys.join();
  const cube=await open('3d',fields,{angles:[-25,60],zoom:1.2,projectTo:[2],distances:true,
    brushCenter:[.25,0,-.1],brushSize:[.2,.3,.25]});
  assert(cube.summary.pairs===3&&cube.options.brushCenter[0]===.25&&(await state()).selectedKeys.join()===priorRows,'3D box changed selection');
  await call('view_update',{id:cube.id,angles:[15,91]},true);
  await call('view_update',{id:bubbles.id,colorField:'not-a-field'},true);
  await call('view_update',{id:lines.id,fields:[fields[0],fields[0]]},true);
  const rotated=await update(cube.id,{clearBox:true,projectTo:[1,0]});
  assert(!rotated.options.brushCenter&&rotated.options.angles[0]===-25&&rotated.options.projectTo.join()==='1,0','3D settings');
  for(const v of [rotated,reordered,constant])await close(v.id);
  const source=await call('table_read',{fields:['p_PJOB00'],offset:3,limit:1});
  const {key,values}=source.rows[0];
  const select={revision:source.revision,mode:'replace',keys:[key]};
  const selected=await call('selection',select);
  assert(selected.selectedCount===1&&selected.selectedKeys[0]===key,'Selection keys');
  await call('selection',{...select,keys:[]},true);
  const chosen=await call('table_read',{fields:['p_PJOB00'],selectedOnly:true});
  assert(chosen.rows.length===1&&chosen.rows[0].key===key,'Stale selection');
  const original=epoch;
  const edit={key,field:'p_PJOB00',input:'12.5'};
  const cell=await call('table_cell',edit);
  assert(cell.rows[0].key===key&&cell.rows[0].values[0]===12.5&&epoch!==original,'Cell update');
  await call('table_cell',{...edit,input:'42',epoch:original},true);
  assert((await state()).selectedKeys[0]===key,'Edit lost selected key');
  const asInt={field:'p_PJOB00',target:'integer'};
  const preview=await call('table_type',{...asInt,action:'preview'});
  assert(preview.invalid>0&&preview.invalid+preview.valid+preview.missing===570,'Conversion validation');
  await call('table_type',{...asInt,action:'apply'},true);
  assert((await state()).epoch===cell.epoch,'Failed type change modified workspace');
  const read=async()=> (await call('table_read',{fields:['p_PJOB00'],key})).rows[0].values[0];
  assert(await read()===12.5,'Stale mutation');
  await call('table_history',{action:'undo'});
  assert(await read()===values[0],'Undo');
  await call('table_history',{action:'redo'});
  assert(await read()===12.5,'Redo');
  await call('table_history',{action:'undo'});
  assert(await read()===values[0],'Second undo');
  const text={field:'p_PJOB00',target:'text'};
  const next=await call('table_type',{...text,action:'preview'});
  assert(next.invalid===0&&next.examples.length===4,'Preview examples');
  const converted=await call('table_type',{...text,action:'apply'});
  assert(converted.to.kind==='text'&&typeof await read()==='string','Actual text conversion');
  await call('table_history',{action:'undo'});
  assert(await read()===values[0],'Undo conversion');
  // Read a pending calculation through the actual transport and compare
  // all 70 rows on the last page with what the application displays.
  const shown=await h.table(driveCalculator,'preview-page',epoch);
  const pending=await call('table_preview');
  const {previewId}=pending;
  assert(pending.totalRows===570&&pending.pages===6&&pending.fields[0]==='CheckCars','Preview metadata');
  const last=await call('table_preview',{page:5,previewId});
  assert(last.rows.length===70&&last.rows.every(({key,values},i)=>
    key===shown[i][0]&&String(values[0]??'NULL')===shown[i][1]),'Calculator page differs from tool');
  await h.capture('calculator-page');
  const match=await call('table_preview',{previewId,search:shown[0][0]});
  assert(match.rows.some(row=>row.key===shown[0][0]),'Missing row in preview');
  await call('table_preview',{previewId:'expired'},true);
  await h.table(driveCalculator,'dismiss-preview');
  await call('table_preview',{previewId},true);
  assert(!(await state()).numeric.includes('CheckCars'),'Preview wrote to table');
  await h.load('ItalyBanks',261);
  await state();
  const xy=['XKM','YKM'];
  const db=await open('dbscan30',xy,{transform:'raw',minPts:8,radius:50,roles:true});
  assert(db.summary.noise===38&&db.summary.counts.length===10,'DBSCAN groups '+JSON.stringify(db));
  const ward=await open('ward',xy,{k:4});
  const tree=await update(ward.id,{k:5});
  assert(tree.summary.counts.length===5&&tree.summary.counts.reduce((s,n)=>s+n,0)===261,'Tree cut');
  const hdb=await open('hdbscan30',xy,{transform:'raw',minPts:7,minSize:7,panel:'condensed',layer:'membership'});
  const totals=hdb.summary;
  assert(totals.counts.reduce((s,n)=>s+n,totals.noise)===261,'HDBSCAN');
  const heat=await open('heat30',['COORD_X','COORD_Y'],{radius:73000,color:'#0088cc'});
  assert(heat.summary.peak===60&&heat.summary.bandwidth===73000,'Heat');
  for(const v of [heat,hdb,tree,db])await close(v.id);
  assert(!(await state()).windows.length,'Leaked studies');
  return {counts,previewRows:pending.totalRows,lastPage:last.rows.length,invalidIntegers:preview.invalid,matrix:reversed.summary,conditional:grid.summary,bubble:bubbles.summary,pcp:reordered.summary,cube:cube.summary,db:db.summary,ward:tree.summary,hdb:totals,heat:heat.summary};
}
module.exports={workspaceExercise};
