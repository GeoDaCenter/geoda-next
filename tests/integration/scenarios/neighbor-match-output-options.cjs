async function matchOutputs({call,toolbar,menu,drive,capture}){
  let epoch=await require('./classic-menus.cjs').sample(toolbar,call,'Oaxaca');
  if(menu)await toolbar(()=>localStorage.setItem('geoda-next.language','zh'));
  const state=()=>call('geoda_workspace_state',{});
  const wait=async f=>{
    for(let i=0;i<400;i++){
      try{const hit=await f();if(hit)return hit}
      catch(e){if(!/busy|StaleEpoch/i.test(e.message))throw e}
      await new Promise(r=>setTimeout(r,20));
    }
    throw Error(String(f));
  };
  if(menu)await menu('Space','neighborMatch');
  else{
    await toolbar(()=>document.querySelector('[data-tool=lisa-menu]').click());
    await wait(()=>toolbar(()=>!!document.querySelector('[data-command=neighborMatch]')));
    await toolbar(()=>document.querySelector('[data-command=neighborMatch]').click());
  }
  const run=fn=>drive('study',fn,'matchOutputs470');
  const label=await run(async()=>{
    const q=s=>document.querySelector('[data-study=neighborMatch] '+s);
    const wait=async f=>{for(let i=0;i<200;i++){if(f())return;await new Promise(r=>setTimeout(r,20))}throw Error(String(f)+' '+q('[role=alert]')?.textContent)};
    await wait(()=>q('#neighbor28-run'));
    for(const name of ['ppov_20','ppovch']){
      const x=q('[data-candidate][value='+name+']');
      x.click();await wait(()=>x.checked);
    }
    const set=(s,v)=>{
      const el=q(s);
      Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el),'value').set.call(el,v);
      el.dispatchEvent(new Event(el.tagName==='INPUT'?'input':'change',{bubbles:true}));
    };
    set('#neighbor28-distance','manhattan');await wait(()=>q('#neighbor28-distance').value==='manhattan');
    set('#neighbor28-transform','mad');await wait(()=>q('#neighbor28-transform').value==='mad');
    if(q('#lisa28-k').value!=='6')throw Error('Default k');
    q('#neighbor28-run').click();
    await wait(()=>q('#neighbor28-card'));
    const card=q('#neighbor28-card'),p=q('#neighbor28-prob'),btn=q('#neighbor28-commit');
    if(card.value!=='card'||p.value!=='cpval'||btn.disabled)throw Error('Match results');
    set('#neighbor28-card','PPOV_20');await wait(()=>btn.disabled&&q('.nm-save [role=alert]'));
    const label=q('.nm-save [role=alert]').textContent;
    set('#neighbor28-card','CpVaL');await wait(()=>btn.disabled&&p.getAttribute('aria-invalid')==='true');
    const choices=q('.nm-save').querySelectorAll('[type=checkbox]');
    choices[1].click();await wait(()=>p.disabled&&!btn.disabled);
    choices[0].click();await wait(()=>card.disabled&&btn.disabled);
    choices[1].click();await wait(()=>!p.disabled);
    choices[0].click();await wait(()=>!card.disabled);
    set('#neighbor28-card','CARD470');set('#neighbor28-prob','CPV470');
    await wait(()=>!btn.disabled);
    return label;
  });
  if(!label.includes(menu?'已存在':'already exists'))throw Error(label);
  if(capture)await capture('outputs','#neighbor28-card');
  await run(()=>document.querySelector('#neighbor28-commit').click());
  const view=await wait(async()=>{const s=await state();return s.epoch!==epoch&&s.windows.find(w=>w.kind==='neighborMatch'&&w.ready)});
  epoch=view.id.split('/')[0];
  const counts=view.summary.counts.map(c=>c.n);
  if(view.options.matchTransform!=='mad'||view.options.distance!=='manhattan'||counts.join()!=='492,73,5')throw Error(JSON.stringify([counts,view.options.matchTransform,view.options.distance]));
  const id=view.id;
  for(let page=0;page<6;page++){
    const r=await call('geoda_neighbor_match',{epoch,id,page});
    const t=await call('geoda_table_read',{epoch,fields:['CARD470','CPV470'],limit:100,offset:page*100});
    if(t.rows.length!==Math.min(100,570-page*100)||t.rows.some(({key,values:[c,p]},j)=>{
      const x=r.rows[j];return x.key!==key||c!==x.cardinality||c!==x.shared.length||p!==x.p||(!c&&p!==null);
    }))throw Error('Match output '+page);
  }
  if(capture)await capture('cardinality','[data-match-card="2"]');
  return {counts,rows:570};
}
module.exports={matchOutputs};
