async function moran({menu,toolbar,call,drive,capture,save,reopen}){
  const wait=async(f,label)=>{
    for(let i=0;i<410;i++){if(await f())return;await new Promise(r=>setTimeout(r,25))}
    throw Error('MORAN: '+(label||f));
  };
  const state=()=>call('geoda_workspace_state',{});
  const epoch=await require('./classic-menus.cjs').sample(toolbar,call,'Oaxaca');
  const kind='moran',fields=['p_PHA20','p_PHA10'];
  await call('geoda_time_group',{epoch,name:'p_PHA',fields:['p_PHA00','p_PHA10','p_PHA20'],labels:['2000','2010','2020']});
  if(menu){
    await toolbar(()=>localStorage.setItem('geoda-next.language','zh'));
    menu('Space','moran');
  }else{
    await toolbar(()=>document.querySelector('[data-tool=moran-menu]').click());
    await wait(()=>toolbar(()=>!!document.querySelector('[data-command=moran]')));
    await toolbar(()=>document.querySelector('[data-command=moran]').click());
  }
  await drive('study',async()=>{
    const q=s=>document.querySelector('.mor-root '+s);
    const wait=async f=>{
      for(let i=0;i<300;i++){if(f())return;await new Promise(r=>setTimeout(r,20))}
      throw Error(String(f)+' '+q('[role=alert]')?.textContent);
    };
    async function set(s,v){
      const el=q(s);Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el),'value').set.call(el,v);el.dispatchEvent(new Event(el.tagName==='INPUT'?'input':'change',{bubbles:true}));
      await wait(()=>q(s).value===v);
    }
    await wait(()=>q('#moran23-variable'));
    await set('#moran23-variable','DIS20');
    q('#moran23-run').click();
    await wait(()=>q('[data-moran-i]'));
    const value=q('[data-moran-i]').dataset.moranI;
    q('[data-moran-edit]').click();
    await wait(()=>q('fieldset').style.display!=='none');
    await set('#moran23-weights','@rook');
    q('#moran23-cancel').click();
    await wait(()=>q('[data-moran-i]')?.dataset.moranI===value&&q('#moran23-weights').value==='');
    q('canvas').dispatchEvent(new MouseEvent('contextmenu',{button:2,bubbles:true,cancelable:true}));
    await wait(()=>q('[data-submenu=Color]'));
    q('[data-submenu=Color]').click();
    await wait(()=>q('[data-moran-color=line]'));
    await set('[data-moran-color=line]','#d56299');
    q('[data-moran-status]').dispatchEvent(new MouseEvent('pointerdown',{bubbles:true}));
    await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
  },'moran187');
  const current=async()=>(await state()).windows.find(w=>w.kind===kind&&w.ready);
  await wait(async()=> (await current())?.options.line==='#d56299');
  const {id}=await current();
  if(capture)await capture('moran');
  const {view:a}=await call('geoda_view_update',{epoch,id,fields:['p_PHA20'],lowess:true,span:.3,permutations:999,seed:123456789,status:false});
  if(+a.summary.i.toFixed(3)!==.286||a.summary.random.p!==.001||a.summary.quadrants.reduce((n,m)=>n+m,0)!==570)throw Error('Univariate '+JSON.stringify(a.summary));
  const {report}=await call('geoda_moran_results',{epoch,id,analytical:true});
  if(!report)throw Error('Analytical');
  const {view:b}=await call('geoda_view_open',{epoch,kind:'moranBi',fields,permutations:999,seed:123456789});
  const {view:d}=await call('geoda_view_open',{epoch,kind:'moranDiff',fields});
  const {view:e}=await call('geoda_view_open',{epoch,kind:'moranEB',fields:['DIS20','PTOT20']});
  if(Math.abs(b.summary.i+.00825089049892056)>1e-11||b.summary.random.p!==.363||
    Math.abs(d.summary.i-.27889133288190954)>1e-11||Math.abs(e.summary.i-.2680213881960578)>1e-11)throw Error('Specialized Moran');
  const page=await call('geoda_moran_results',{epoch,id:d.id,offset:12,limit:4});
  if(page.total!==570||page.rows.length!==4||!page.rows.every(r=>[r.z,r.lag,r.derived].every(Number.isFinite)))throw Error('Page');
  await save(wait);
  await toolbar(()=>{document.querySelector('[data-tool=CLOSE]').click();document.querySelector('.close-workspace [value=close]').click()});
  await wait(()=>toolbar(()=>!!document.querySelector('[data-tool=OPEN]:enabled')));
  await reopen();
  await wait(()=>toolbar(()=>!!document.querySelector('[data-tool=TABLE]:enabled')));
  await wait(async()=> (await state()).windows.filter(w=>w.kind.startsWith('moran')&&w.ready).length===4,'restore four plots');
  const u=await current();
  if(u.options.line!=='#d56299'||u.options.status||u.summary.random.p!==.001||u.summary.i!==a.summary.i)throw Error('Restore');
  const diff=(await state()).windows.find(w=>w.kind==='moranDiff');
  const out=await call('geoda_moran_results',{epoch:diff.id.split('/')[0],id:diff.id,fields:['MORAN_STD','MORAN_LAG','DIFF_VAL']});
  return {i:a.summary.i,bivariate:b.summary.i,p:b.summary.random.p,difference:d.summary.i,eb:e.summary.i,rows:out.rows,restored:4};
}
module.exports={moran};
