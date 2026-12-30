async function layerDialog({call,toolbar,menu,drive,capture,save,reopen}){
  const epoch=await require('./classic-menus.cjs').sample(toolbar,call,'Carjackings');
  const wait=async(f,label)=>{
    for(let i=0;i<400;i++){const val=await f();if(val)return val;await new Promise(r=>setTimeout(r,25))}
    throw Error(label||String(f));
  };
  const state=()=>call('geoda_workspace_state',{});
  const map=()=>call('geoda_map_state',{});
  if(menu)await toolbar(()=>{localStorage.setItem('geoda-next.language','zh');window.dispatchEvent(new Event('geoda-next.language'))});
  const settings=async epoch=>{
    if(menu)await call('geoda_layer_settings',{epoch});
    else await toolbar(()=>document.querySelector('#layer-settings').click());
  };
  await settings(epoch);
  const title=await drive('layerSettings',async()=>{
    const q=s=>document.querySelector(s);
    while(!q('#layer-settings-dialog[open]'))await new Promise(r=>setTimeout(r,20));
    const title=q('#map-settings-title').textContent;
    if(q('#associate-field')||!q('[data-current=true] small').textContent.includes('0/1,412'))throw Error('Single layer');
    const row=q('[data-current=true]');
    row.dispatchEvent(new KeyboardEvent('keydown',{key:'F10',shiftKey:true,bubbles:true,cancelable:true}));
    await new Promise(requestAnimationFrame);
    if(!q('#layer-menu-full')||!q('#layer-menu-zoom').disabled||q('#layer-menu-remove')||!q('#layer-menu-associate').disabled)throw Error('Single layer menu');
    if(window.geo)q('#layer-settings-close').click();
    else q('#layer-styles').click();
    return title;
  },'layerDialog244');
  if(title!==(menu?'地图图层设置':'Map Layer Settings'))throw Error(title);
  if(!menu){
    await wait(()=>toolbar(()=>!!document.querySelector('#map-panel:popover-open')));
    await toolbar(()=>document.querySelector('.map-head button').click());
  }
  const {epoch:version}=await call('geoda_layer_add',{epoch,name:'ChicagoCCA'});
  const {layers,revision}=await state();
  const {rows}=await call('geoda_table_read',{epoch:version,fields:['Commu_Area'],limit:3});
  await call('geoda_selection',{epoch:version,revision,mode:'replace',keys:rows.map(r=>r.key)});
  await settings(version);
  await drive('layerSettings',async()=>{
    const q=s=>document.querySelector(s);
    const until=async f=>{
      for(let i=0;i<400;i++){if(f())return;await new Promise(r=>setTimeout(r,20))}
      throw Error(String(f)+' '+q('#layer-settings-dialog')?.innerText);
    };
    await until(()=>q('[data-current=true] small')?.textContent.includes('3/1,412'));
    const toggle=q('[role=switch][aria-label=ChicagoCCA]');
    for(const flag of ['false','true']){
      toggle.click();
      await until(()=>toggle.getAttribute('aria-checked')===flag);
    }
    for(const current of ['false','true']){
      q('[data-current='+current+']').dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,cancelable:true}));
      await until(()=>q('#layer-menu-associate:enabled'));
      if(!!q('#layer-menu-fill')!==(current==='false'))throw Error('Wrong style menu');
      if(current==='false'){
        q('#layer-menu-fill').click();await until(()=>document.activeElement===q('#overlay-fill'));
        q('#overlay-fill').closest('details').open=false;
      }else q('#layer-menu-associate').click();
    }
    await until(()=>document.activeElement===q('#associate-field'));
    if(!q('#associate-set').disabled||q('#associate-lines').checked)throw Error('Initial association choices');
    for(const [id,value] of [['field','area_num_1'],['source','Commu_Area']]){
      const el=q('#associate-'+id);
      el.value=value;el.dispatchEvent(new Event('change',{bubbles:true}));
    }
    q('#associate-lines').click();
    await until(()=>q('#associate-set:enabled')&&q('#associate-color:enabled'));
  },'layerDialog244');
  if(capture)await capture('association','#layer-settings-dialog');
  await drive('layerSettings',()=>document.querySelector('#associate-set').click(),'layerDialog244');
  const first=await wait(async()=> (await map()).associations?.[0]);
  if(first.pairs!==1412||first.related!==3||!first.lines)throw Error('Joined IDs '+JSON.stringify(first));
  const edit=args=>call('geoda_map_association',{index:0,layerId:layers[0].layerId,...args});
  for(const bad of [{layerId:'old',clear:true},{sourceSequence:true,sourceField:'ID',targetSequence:true}]){
    let rejected=false;
    try{await edit(bad)}catch{rejected=true}
    if(!rejected)throw Error('Bad key accepted');
  }
  const seq=(await edit({sourceField:'Commu_Area',targetSequence:true})).associations[0];
  if(seq.pairs!==1408||seq.unmatched!==4||seq.lines)throw Error('Zero-based sequence '+JSON.stringify(seq));
  if((await edit({clear:true})).associations.length)throw Error('Clear');
  await edit({sourceSequence:true,targetSequence:true,lines:true,color:'#446699'});
  await save(wait);
  await toolbar(()=>{document.querySelector('[data-tool=CLOSE]').click();document.querySelector('.close-workspace [value=close]').click()});
  await wait(()=>toolbar(()=>!!document.querySelector('[data-tool=OPEN]:enabled')));
  await reopen();
  await wait(()=>toolbar(()=>!!document.querySelector('[data-tool=TABLE]:enabled')));

  const stored=(await map()).associations[0];
  if(stored.pairs!==77||stored.related!==3||stored.color!=='#446699')throw Error('Reload '+JSON.stringify(stored));
  return {title,first,seq,stored};
}
module.exports={layerDialog};
