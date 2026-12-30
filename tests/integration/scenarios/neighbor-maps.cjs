async function neighborMaps({menu,toolbar,call,drive,capture,save,reopen}){
  const wait=async(f,label)=>{
    for(let i=0;i<410;i++){if(await f())return;await new Promise(r=>setTimeout(r,25))}
    throw Error('neighborMaps: '+(label||f));
  };
  const state=()=>call('geoda_workspace_state',{});
  const epoch=await require('./classic-menus.cjs').sample(toolbar,call,'ChicagoSDOH');
  const kind='neighborMatch';
  if(menu){
    await toolbar(()=>localStorage.setItem('geoda-next.language','zh'));
    menu('Space','neighborMatch');
  }else{
    await toolbar(()=>document.querySelector('[data-tool=lisa-menu]').click());
    await wait(()=>toolbar(()=>!!document.querySelector('[data-command=neighborMatch]')));
    await toolbar(()=>document.querySelector('[data-command=neighborMatch]').click());
  }
  await drive('study',async()=>{
    const q=s=>document.querySelector('[data-study=neighborMatch] '+s);
    const wait=async f=>{
      for(let i=0;i<300;i++){if(f())return;await new Promise(r=>setTimeout(r,20))}
      throw Error(String(f)+' '+q('[role=alert]')?.textContent);
    };
    async function set(s,v){
      const el=q(s);Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el),'value').set.call(el,v);el.dispatchEvent(new Event(el.tagName==='INPUT'?'input':'change',{bubbles:true}));
      await wait(()=>q(s).value===v);
    }

    await wait(()=>q('#neighbor28-run'));
    if(!q('#neighbor28-run').disabled||q('#lisa28-k').value!=='6'||q('#lisa28-epsg').value!=='3435')throw Error('Settings');
    for(const f of ['ChldPvt14','EP_CROWD','EP_UNINSUR'])q('#lisa28-fields input[value="'+f+'"]').click();
    await wait(()=>!q('#neighbor28-run').disabled);
    q('#neighbor28-run').click();
    await wait(()=>q('#neighbor28-card'));
    if(q('#neighbor28-card').value!=='card'||q('#neighbor28-prob').value!=='cpval'||q('svg[data-match-graph]'))throw Error('Save fields');
    q('#neighbor28-close').click();
    await wait(()=>!q('#neighbor28-card'));
    q('#neighbor28-run').click();
    await wait(()=>q('#neighbor28-commit:enabled'));
    q('#neighbor28-commit').click();
  },'neighborMaps199');
  const find=async()=>(await state()).windows.find(w=>w.kind===kind&&w.ready);
  await wait(async()=>{
    try{return epoch!==(await state()).epoch&&await find()}
    catch(e){if(!/Workspace is busy|StaleEpoch/.test(e.message))throw e}
  },'save match');
  const a=await find(),next=a.id.split('/')[0];
  const counts=w=>w.summary.counts.map(c=>c.n).join();
  if(a.summary.members||counts(a)!=='680,101,10'||a.summary.matches!==10)throw Error('IL East '+counts(a));
  await drive('study',async()=>{
    const q=s=>document.querySelector('[data-study=neighborMatch] '+s);
    const wait=async f=>{
      for(let i=0;i<300;i++){if(f())return;await new Promise(r=>setTimeout(r,20))}
      throw Error(String(f));
    };
    await wait(()=>q('[data-match-edges]'));
    if(!q('[data-match-edges]').getAttribute('d')||q('#compare84').value!=='cardinality')throw Error('Default edges');
    q('.nm-side svg').dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,cancelable:true}));
    await wait(()=>q('[data-submenu=Connectivity]')?.offsetWidth);
    q('[data-submenu=Connectivity]').click();
    await wait(()=>q('[data-match-style=connections]')?.offsetWidth);
    q('[data-match-style=connections]').click();
    await wait(()=>!q('[data-match-edges]'));
    q('[data-match-style=connections]').click();
    const el=q('[data-match-style=edgeWidth]');
    el.value='strong';el.dispatchEvent(new Event('change',{bubbles:true}));
    await wait(()=>q('[data-match-edges]')?.getAttribute('stroke-width')==='1.65');
    q('[data-match-card="2"]').click();
  },'neighborMaps199');
  await wait(async()=>(await find()).options.edgeWidth==='strong'&&(await state()).selectedCount===10,'edge style and selection');
  if(capture)await capture('matches','[data-study=neighborMatch] .nm-side svg');
  const fields=['card','cpval'];
  const compare=async(epoch,fields,id)=>{
    let n=0;
    for(let page=0;page<8;page++){
      const t=await call('geoda_table_read',{epoch,fields,offset:page*100,limit:100});
      const r=await call('geoda_neighbor_match',{epoch,id,page});
      if(t.rows.length!==r.rows.length||t.rows.some(({values:[c,p]},i)=>c!==r.rows[i].cardinality||p!==r.rows[i].p||c!==r.rows[i].shared.length))
        throw Error('Cardinality or probability page '+page);
      n+=r.rows.length;
    }
    if(n!==791)throw Error('Missing rows');
  };
  await compare(next,fields,a.id);
  const geo=(await call('geoda_view_update',{epoch:next,id:a.id,epsg:4326,shape:'circle',lineColor:'#b03a22',neighbors:true})).view;
  if(counts(geo)!=='684,99,8')throw Error('Original GeoJSON '+counts(geo));
  await save(wait);
  await toolbar(()=>{document.querySelector('[data-tool=CLOSE]').click();document.querySelector('.close-workspace [value=close]').click()});
  await wait(()=>toolbar(()=>!!document.querySelector('[data-tool=OPEN]:enabled')));
  await reopen();
  await wait(()=>toolbar(()=>!!document.querySelector('[data-tool=TABLE]:enabled')));

  await wait(()=>find(),'restore match');
  const b=await find(),version=b.id.split('/')[0];
  if(counts(b)!==counts(geo)||b.options.lineColor!=='#b03a22'||b.options.shape!=='circle'||!b.options.neighbors||b.options.edgeWidth!=='strong')throw Error('Restored display');
  const saved=await call('geoda_lisa_save',{epoch:version,id:b.id,cardinalityField:'card_ll',probabilityField:'p_ll'});
  const r=await call('geoda_table_read',{epoch:saved.epoch,fields:['card_ll','p_ll'],limit:100});
  if(!r.rows.some(({values:[c,p]})=>c>0&&p>0))throw Error('Saved results');
  return {book:counts(a),original:counts(geo),rows:saved.rows};
}
module.exports={neighborMaps};
