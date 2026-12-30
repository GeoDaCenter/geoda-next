// Use a real DuckDB save and reopen. Substitute the platform's file boundary only.
async function roundTrip({call,toolbar,save,reopen}){
  const wait=async(f,label)=>{
    for(let i=0;i<500;i++){
      if(await f())return;
      await new Promise(r=>setTimeout(r,30));
    }
    throw Error('Timeout '+label);
  };
  const empty=()=>toolbar(()=>!!document.querySelector('[data-tool=OPEN]:enabled'));
  const active=()=>toolbar(()=>!!document.querySelector('[data-tool=TABLE]:enabled'));
  const timed=()=>toolbar(()=>!!document.querySelector('[data-tool=time]:enabled'));
  await wait(empty,'startup');
  const {epoch}=await call('geoda_open_sample',{name:'Guerry'});
  await wait(active,'sample');
  if(await timed())throw Error('Time should require groups');
  if(!await toolbar(()=>!document.querySelector('.board')||
    document.querySelectorAll('.board .plot').length===1&&document.querySelector('.board .plot').clientWidth>innerWidth*.8))
    throw Error('Expected a single wide map');
  await call('geoda_time_group',{epoch,name:'Crime',fields:['Crm_prs','Crm_prp'],labels:['A','B']});
  await wait(timed,'time tool');
  const position=[.75,.4],background='#f7f0ed';
  await call('geoda_map_legend',{position,width:287,background,precision:2,scientific:true});
  const {view:cart}=await call('geoda_view_open',{epoch,kind:'cartogram',fields:['Litercy','Crm_prs'],
    style:'geoquantile',k:3,legendPosition:[.25,.75],legendWidth:246,legendBackground:background,displayDigits:3});
  const circles=async id=>(await call('geoda_analysis_rows',{epoch,id})).rows.map(r=>r.circle);
  const initial=await circles(cart.id);
  const {view:plain}=await call('geoda_view_update',{epoch,id:cart.id,style:'themeless'});
  if(plain.summary.legend.length!==1||plain.summary.iterations!==cart.summary.iterations||
     initial.length!==85||!initial[0]?.radius||JSON.stringify(await circles(plain.id))!==JSON.stringify(initial))
    throw Error('Cartogram theme changed the layout');
  const {style}=await call('geoda_custom_breaks',{epoch,action:'create',title:'Crime classes',field:'Crm_prs',
    breaks:[15000,25000],labels:['A','B','C'],colors:['#ffede0','#fc8d59','#b30000']});
  const {view:custom}=await call('geoda_view_update',{epoch,id:cart.id,style,shape:'line',status:false});
  const before=await call('geoda_workspace_state',{});
  // A paused cursor and a later manual brush are independent project state.
  await call('geoda_view_open',{epoch,kind:'movie',fields:['Litercy'],frame:4,
    descending:true,reverse:true,speed:5,revision:before.revision});
  const linked=await call('geoda_workspace_state',{});
  if(linked.selectedCount!==4)throw Error('Animation failed to select four observations');
  const manual=linked.selectedKeys.slice(0,1);
  await call('geoda_selection',{epoch,revision:linked.revision,mode:'replace',keys:manual});
  const visible=await call('geoda_table_show',{epoch:before.epoch});
  if(!visible.visible)throw Error('Table not visible');
  await save(wait);
  await toolbar(()=>{
    document.querySelector('[data-tool=CLOSE]').click();
    document.querySelector('.close-workspace [value=close]').click();
  });
  await wait(empty,'closed');
  await reopen();
  await wait(active,'project load');
  await wait(timed,'restored Time');
  const after=await call('geoda_workspace_state',{});
  if(!after.epoch||before.epoch===after.epoch||JSON.stringify(before.time)!==JSON.stringify(after.time)||after.rowCount!==85)
    throw Error('Time group or epoch did not survive save and restore correctly');
  await wait(async()=>{
    const state=await call('geoda_workspace_state',{});
    const m=state.windows.find(w=>w.kind==='movie'&&w.ready);
    if(!m)return false;
    if(m.fields.join()!=='Litercy'||m.options.frame!==4||!m.options.reverse||!m.options.descending||
       m.options.speed!==5||m.summary.playing||m.summary.linked||
       JSON.stringify(state.selectedKeys)!==JSON.stringify(manual))
      throw Error('Restoring animation lost the paused cursor or replaced the manual selection');
    return true;
  },'restored Animation');
  const {legend}=await call('geoda_map_state',{});
  if(legend.width!==287||legend.background!==background||legend.precision!==2||!legend.scientific||
     JSON.stringify(legend.position)!==JSON.stringify(position))throw Error('Main legend lost '+JSON.stringify(legend));
  await wait(async()=>{
    const s=await call('geoda_workspace_state',{});
    const restored=s.windows.find(w=>w.kind==='cartogram'&&w.ready);
    if(!restored)return false;
    const o=restored.options;
    if(!s.mapStyles.includes(style)||o.style!==style||o.shape!=='line'||o.status!==false||
      JSON.stringify(restored.summary.legend)!==JSON.stringify(custom.summary.legend))
      throw Error('Cartogram settings or classes changed on reopen '+JSON.stringify(restored.summary.legend));
    return o.legendWidth===246&&o.appearance?.background===background&&o.appearance.precision===3&&
      JSON.stringify(o.legendPosition)==='[0.25,0.75]';
  },'cartogram legend');
  await toolbar(()=>document.querySelector('[data-tool=time]').click());
  await wait(async()=>(await call('geoda_workspace_state',{})).windows.some(w=>w.kind==='timePlayer'),'Time Player');
  return {style,counts:custom.summary.legend.map(c=>c.count),position:legend.position,width:legend.width,background:legend.background,rows:after.rowCount,group:after.time.groups[0],periods:after.time.labels,table:visible.visible};
}
module.exports={roundTrip};
