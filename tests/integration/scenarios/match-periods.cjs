async function matchPeriods({menu,toolbar,call,drive,capture}){
  const first=await require('./classic-menus.cjs').sample(toolbar,call,'Oaxaca');
  if(menu)await toolbar(()=>localStorage.setItem('geoda-next.language','zh'));
  const state=()=>call('geoda_workspace_state',{});
  const wait=async f=>{
    for(let i=0;i<460;i++){
      try{const v=await f();if(v)return v}
      catch(e){if(!/Workspace is busy|StaleEpoch/.test(e.message))throw e}
      await new Promise(r=>setTimeout(r,25));
    }
    throw Error(String(f));
  };
  const kind='neighborMatch',fields=['p_PHA10','p_PHA20'],labels=['p_PHA (2010)','p_PHA (2020)'];
  await call('geoda_time_group',{epoch:first,name:'p_PHA',fields:['p_PHA00',...fields],labels:['2000','2010','2020']});
  if(menu)await menu('Space',kind);
  else{
    await toolbar(()=>document.querySelector('[data-tool=lisa-menu]').click());
    await wait(()=>toolbar(()=>!!document.querySelector('[data-command=neighborMatch]')));
    await toolbar(()=>document.querySelector('[data-command=neighborMatch]').click());
  }
  await drive('study',async()=>{
    const q=s=>document.querySelector('[data-study=neighborMatch] '+s);
    const wait=async f=>{
      for(let i=0;i<350;i++){if(f())return;await new Promise(r=>setTimeout(r,25))}
      throw Error(String(f)+' '+q('[role=alert]')?.textContent);
    };
    await wait(()=>q('#neighbor28-run'));
    for(const year of ['10','20']){
      const el=q('[data-candidate][value=p_PHA'+year+']');
      if(el.getAttribute('aria-label')!=='p_PHA (20'+year+')')throw Error('Picker');
      el.click();await wait(()=>el.checked);
    }
    q('#neighbor28-run').click();
    await wait(()=>q('#neighbor28-commit:enabled'));
    q('#neighbor28-commit').click();
  },'matchPeriods428');
  const source=await wait(async()=>{const s=await state();return s.epoch!==first&&s.windows.find(w=>w.kind===kind&&w.ready)});
  const epoch=source.id.split('/')[0],id=source.id;
  const counts=source.summary.counts.map(c=>c.n);
  if(counts.join()!=='494,70,5,1'||source.summary.inputLabels.join()!==labels.join())throw Error('Classic Oaxaca '+counts+' '+source.summary.inputLabels);
  if(capture)await capture('map','[data-match-card="3"]');
  const rows=await call('geoda_neighbor_match',{epoch,id,cardinality:2});
  if(rows.inputLabels?.join()!==labels.join()||rows.matches!==5)throw Error('Group labels');
  const keys=rows.rows.map(r=>r.key);
  await call('geoda_selection',{epoch,revision:(await state()).revision,keys,mode:'replace'});
  await call('geoda_view_update',{epoch,id,matchPanel:'graphs'});
  const children=await wait(async()=>{
    const found=(await state()).windows.filter(w=>w.sourceId===id&&w.ready&&w.map==='matches');
    if(found.length===2)return found;
  });
  for(const w of children){
    if(!labels.every(s=>w.title.includes(s)))throw Error(w.title);
    const image=await call('geoda_lisa_map',{epoch,id:w.id,map:'matches',output:'svg',layout:{width:796,height:565,dpi:150}});
    const svg=new TextDecoder().decode(Uint8Array.from(atob(image.base64),c=>c.charCodeAt(0)));
    if(!labels.every(s=>svg.includes(s))||!svg.includes('data-marked="true"'))throw Error('Child SVG '+w.role);
  }
  await drive('study',async()=>{
    const root=document.querySelector('[data-study=mapOutput] .nm-root');
    const q=s=>root?.querySelector(s);
    const wait=async f=>{
      for(let i=0;i<280;i++){if(f())return;await new Promise(r=>setTimeout(r,25))}
      throw Error(String(f)+' '+root?.innerText.slice(-155));
    };
    await wait(()=>q('.nm-canvas svg'));
    q('.nm-canvas svg').dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,cancelable:true}));
    await wait(()=>q('[data-match-save-selection]'));
    q('[data-match-save-selection]').click();
    await wait(()=>q('[data-study-selection][open]'));
    if(q('[data-included]').dataset.included!=='5'||q('#weights22-count-field').value!=='SELECTED')throw Error('Child selection');
    q('#weights22-save-count').click();
  },'matchPeriods428:child');
  const saved=await wait(async()=>{const s=await state();return s.epoch!==epoch&&s});
  let n=0;
  for(let offset=0;offset<570;offset+=100){
    const page=await call('geoda_table_read',{epoch:saved.epoch,fields:['card','cpval','SELECTED'],offset,limit:100});
    for(const {key,values:[c,p,mask]} of page.rows){
      if(mask!==Number(c===2)||keys.includes(key)!==(c===2)||!(p>=0&&p<=1))throw Error('Saved fields '+key);
      n++;
    }
  }
  if(n!==570||saved.selectedCount!==5)throw Error('Saved selection');
  return {labels,counts,rows:n,selected:saved.selectedCount,children:children.map(w=>w.role)};
}
module.exports={matchPeriods};
