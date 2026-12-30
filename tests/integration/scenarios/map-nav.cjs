async function mapNav({call,toolbar,menu,save,reopen}){
  const epoch=await require('./classic-menus.cjs').sample(toolbar,call,'Carjackings');
  const wait=async(f,label)=>{
    for(let i=0;i<400;i++){const val=await f();if(val)return val;await new Promise(r=>setTimeout(r,25))}
    throw Error(label||String(f));
  };
  const state=()=>call('geoda_workspace_state',{});
  const map=()=>call('geoda_map_state',{});
  const view=args=>call('geoda_map_view',args);
  const drag=(tool,a,b,opts={})=>call('geoda_map_navigate',{tool,a,...(b?{b}:{}),...opts});
  const cameras=[];
  function check({camera,layers},...expected){
    if(layers.length!==2||camera.some((x,i)=>Math.abs(x-expected[i])>.0001))
      throw Error('Expected '+expected+' got '+camera+' for '+layers.length+' layers');
    cameras.push(camera);
  }
  const {epoch:version}=await call('geoda_layer_add',{epoch,name:'ChicagoCCA'});
  const {revision}=await state();
  const {rows}=await call('geoda_table_read',{epoch:version,fields:['Commu_Area'],limit:3});
  const selected=await call('geoda_selection',{epoch:version,revision,mode:'replace',keys:rows.map(r=>r.key)});
  await view({tool:'zoomIn'});
  check(await drag('zoomIn',[.75,.25]),.5,.5,1);
  check(await drag('zoomIn',[.75,.5],[.25,.25],{frame:[2,1]}),.5,.375,4);
  check(await drag('zoomIn',[.25,.25],null,{reverse:true}),.5,.375,2);
  await view({tool:'pan'});
  check(await drag('pan',[.5,.5],[.375,.625]),.625,.25,2);
  for(const f of [()=>drag('zoomIn',[0,0],[1,1]),()=>drag('pan',[0,0]),()=>view({camera:[0,0,0]})]){
    let rejected=false;try{await f()}catch{rejected=true}
    if(!rejected)throw Error('Invalid gesture accepted');
  }
  await view({tool:'zoomOut'});
  for(let i=0;i<=8;i++)check(await drag('zoomOut',[.23,.77]),.625,.25,2**-i);
  await view({tool:'pan'});
  check(await drag('pan',[0,0],[16,-4]),-15.375,4.25,1/256);
  if((await map()).basemap.source!=='atlas')throw Error('Missing default roads and borders');
  await call('geoda_map_basemap',{source:'earth'});
  if((await state()).revision!==selected.revision)throw Error('Navigation altered linked keys');
  await save(wait);
  await toolbar(()=>{document.querySelector('[data-tool=CLOSE]').click();document.querySelector('.close-workspace [value=close]').click()});
  await wait(()=>toolbar(()=>!!document.querySelector('[data-tool=OPEN]:enabled')));
  await reopen();
  await wait(()=>toolbar(()=>!!document.querySelector('[data-tool=TABLE]:enabled')));

  check(await map(),-15.375,4.25,1/256);
  if((await map()).basemap.source!=='earth'||(await state()).selectedCount!==3)
    throw Error('Lost explicit World source or selected keys');
  await view({tool:'zoomIn'});
  check(await drag('zoomIn',[.25,.25],[.75,.75]),.5,.5,2);
  check(await view({fit:true}),.5,.5,1);
  if(!menu)await toolbar(async()=>{
    const q=s=>document.querySelector(s), el=q('.plot.map');
    const wait=async f=>{
      for(let i=0;i<200;i++){if(f())return;await new Promise(r=>setTimeout(r,25))}
      throw Error(String(f)+' '+q('.map-tools')?.dataset.camera+' '+q('.map-tools')?.dataset.tool+' '+q('[role=alert]')?.textContent);
    };
    // The command can finish before React has painted the fitted camera.
    await wait(()=>el?.fit?.[0]>0&&JSON.parse(q('.map-tools').dataset.camera).join()==='0.5,0.5,1');
    const run=async(tool,from,to,z,shiftKey=false)=>{
      if(q('.map-tools').dataset.tool!==tool)q('#layer-'+tool).click();
      await wait(()=>q('.map-tools').dataset.tool===tool);
      const r=el.getBoundingClientRect();
      const send=(type,[x,y])=>el.dispatchEvent(new PointerEvent(type,{bubbles:true,button:0,pointerId:4,shiftKey,
        clientX:r.left+r.width/2+x*(r.width-34),clientY:r.top+r.height/2+y*(r.height-24)}));
      send('pointerdown',from);send('pointermove',to);send('pointerup',to);
      await wait(()=>Math.abs(JSON.parse(q('.map-tools').dataset.camera)[2]-z)<.02);
    };
    const apple=/^Mac/i.test(navigator.userAgentData?.platform??navigator.platform);
    const modifier=apple?'metaKey':'ctrlKey';
    const tip=q('.map-selection .pan-tip');
    if(!tip?.textContent.includes(apple?'Command':'Ctrl')||!tip.offsetWidth)throw Error('Missing platform pan tip');
    const camera=()=>JSON.parse(q('.map-tools').dataset.camera);
    for(const tool of ['select','zoomIn','zoomOut','pan']){
      q('#layer-'+tool).click();
      await wait(()=>q('.map-tools').dataset.tool===tool);
      const before=camera(),r=el.getBoundingClientRect();
      const send=(type,dx,key)=>el.dispatchEvent(new PointerEvent(type,{bubbles:true,button:0,pointerId:5,
        [modifier]:key,clientX:r.left+r.width/2+dx,clientY:r.top+r.height/2}));
      send('pointerdown',0,tool!=='pan');
      send('pointermove',14,false);
      if(!el.dataset.panning||el.querySelector('.brush'))throw Error('Unexpected brush during '+tool);
      send('pointerup',24,false);
      await wait(()=>camera()[0]<before[0]);
      if(camera()[2]!==before[2]||q('.map-tools').dataset.tool!==tool||el.dataset.panning)
        throw Error('Pan changed the selected tool or scale');
    }
    q('#layer-fit').click();
    await wait(()=>camera().join()==='0.5,0.5,1');
    const wheel=deltaY=>{
      const r=el.getBoundingClientRect();
      el.dispatchEvent(new WheelEvent('wheel',{bubbles:true,cancelable:true,deltaY,
        clientX:r.left+r.width/2,clientY:r.top+r.height/2}));
    };
    const scale=()=>JSON.parse(q('.map-tools').dataset.camera)[2];
    wheel(1000);
    await wait(()=>scale()>0&&scale()<1/128);
    wheel(-1000);
    await wait(()=>scale()>.9);
    q('#layer-fit').click();
    await wait(()=>JSON.parse(q('.map-tools').dataset.camera).join()==='0.5,0.5,1');
    await run('zoomIn',[.25,.1],[-.25,-.1],2);
    await run('zoomIn',[0,0],[0,0],1,true);
    await run('zoomOut',[.1,.1],[.1,.1],.5);
    q('#layer-fit').click();
    await wait(()=>JSON.parse(q('.map-tools').dataset.camera).join()==='0.5,0.5,1');
  });
  if((await state()).selectedCount!==3)throw Error('Shortcut pan changed selection');
  return {cameras,layers:(await map()).layers.map(l=>l.name)};
}
module.exports={mapNav};
