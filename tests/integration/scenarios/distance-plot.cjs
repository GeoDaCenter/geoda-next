async function distplot({menu,toolbar,call,drive,capture,save,reopen}){
  const wait=async(f,label)=>{
    for(let i=0;i<410;i++){if(await f())return;await new Promise(r=>setTimeout(r,25))}
    throw Error('distplot: '+(label||f));
  };
  const state=()=>call('geoda_workspace_state',{});
  const epoch=await require('./classic-menus.cjs').sample(toolbar,call,'ItalyBanks');
  const kind='distanceScatter';
  if(menu){
    await toolbar(()=>localStorage.setItem('geoda-next.language','zh'));
    menu('Space','distanceScatter');
  }else{
    await toolbar(()=>document.querySelector('[data-tool=pair-menu]').click());
    await wait(()=>toolbar(()=>!!document.querySelector('[data-command=distanceScatter]')));
    await toolbar(()=>document.querySelector('[data-command=distanceScatter]').click());
  }
  await drive('study',async()=>{
    const q=s=>document.querySelector('.pairs23 '+s);
    const wait=async f=>{
      for(let i=0;i<300;i++){if(f())return;await new Promise(r=>setTimeout(r,20))}
      throw Error(String(f)+' '+q('[role=alert]')?.textContent);
    };
    async function set(s,v){
      const el=q(s);Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el),'value').set.call(el,v);el.dispatchEvent(new Event(el.tagName==='INPUT'?'input':'change',{bubbles:true}));
      await wait(()=>q(s).value===v);
    }
    await wait(()=>q('[data-estimated="17095"]'));
    const second=()=>q('[data-candidate][value="TE_IN_16"]');
    for(const active of [true,false,true]){
      second().click();
      await wait(()=>second().checked===active&&q('[data-variable="1"]')!=null===active);
    }
    const slider='[data-max-distance]';
    const normal=+q('[aria-label="Distance cutoff"]').value;
    await set('[aria-label="Slider limit"]','diagonal');
    await wait(()=>+q('[aria-label="Distance cutoff"]').value<normal);
    await set(slider,'1000');
    await set('[aria-label="Slider limit"]','pairs');
    await set('[aria-label="Distance cutoff"]','150000');
    q('button[type=submit]').click();
    await wait(()=>q('[data-pairs="6579"]'));
    if(+q('[data-x-bound]').dataset.xBound!==150000)throw Error('X axis');
    const curve=q('[data-fit]').dataset.fit;
    q('svg').dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,cancelable:true}));
    await wait(()=>q('[data-edit-smoother]'));
    q('[data-edit-smoother]').click();
    await wait(()=>q('[data-loess]'));
    await set('[data-loess] [name=span]','0.5');
    q('[data-loess] button[type=button]').click();
    await wait(()=>!q('[data-loess]'));
    if(q('[data-fit]').dataset.fit!==curve)throw Error('Changed on Close');
    const page=async name=>{
      q('svg').dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,cancelable:true}));
      await wait(()=>q('[data-submenu="'+name+'"]'));
      q('[data-submenu="'+name+'"]').click();
      await wait(()=>q('[data-back]'));
    };
    await page('Axis Option');
    q('.lisa-actions div:not([hidden]) .pair-flag input').click();
    await wait(()=>q('[aria-label="Y maximum"]'));
    await set('[aria-label="Y maximum"]','1.8');
    q('.pair-range button').click();
    await wait(()=>q('svg g text').textContent==='1.8');
    await page('Color');
    await set('.colors76 input[name=line]','#853694');
    await wait(()=>q('[data-fit]').getAttribute('stroke')==='#853694');
    await page('View');
    q('.lisa-actions div:not([hidden]) .pair-flag input').click();
    await wait(()=>q('svg svg path'));
    q('.pair-details80 summary').dispatchEvent(new MouseEvent('pointerdown',{bubbles:true}));
    q('.pair-details80 summary').click();
    await set('[aria-label="Pair by distance"]','76');
    q('#link-pair80').click();
    await wait(()=>+q('[data-highlighted]').dataset.highlighted>0);
    await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
  },'distplot189');
  const current=async()=>(await state()).windows.find(w=>w.kind===kind&&w.ready);
  await wait(async()=> (await current())?.options.points,'view');
  const {id,summary,options}=await current();
  if(capture)await capture('distance');
  const ref=require('../../reference/distance-plots.json').curves;
  function compare(curve,reference){
    if(curve.length!==reference.grid.length||
       curve.some((p,i)=>p.some((x,j)=>Math.abs(x-reference.grid[i][j])>1e-10*Math.max(1,Math.abs(x)))))throw Error('LOESS '+JSON.stringify(curve[0]));
  }
  compare(summary.curve,ref.both);
  if(options.line!=='#853694'||options.valueRange[1]!==1.8)throw Error('Menu');
  const page=await call('geoda_pair_rows',{epoch,id,offset:75,limit:1});
  const row=page.rows[0];
  if(!row.source||!row.target||row.source===row.target||Math.abs(row.geographicDistance-8199.136114105779)>1e-8||Math.abs(row.variableDistance-.6205331267339984)>1e-10)throw Error('Pair '+JSON.stringify(page));
  const {view:u}=await call('geoda_view_update',{epoch,id,variableDistance:'rootL1',points:false});
  compare(u.summary.curve,ref.legacyL1);
  const {view:b}=await call('geoda_view_open',{epoch,kind,fields:['LLP_16'],coordinates:['COORD_X','COORD_Y'],span:.5,family:'symmetric',degree:2,cutoff:150000});
  compare(b.summary.curve,ref.robust);
  await save(wait);
  await toolbar(()=>{document.querySelector('[data-tool=CLOSE]').click();document.querySelector('.close-workspace [value=close]').click()});
  await wait(()=>toolbar(()=>!!document.querySelector('[data-tool=OPEN]:enabled')));
  await reopen();
  await wait(()=>toolbar(()=>!!document.querySelector('[data-tool=TABLE]:enabled')));
  const restored=async()=>(await state()).windows.filter(w=>w.kind===kind&&w.ready);
  await wait(async()=> (await restored()).length===2,'restore');
  const plots=await restored(),a=plots.find(w=>w.fields.length===2);
  if(a.options.valueRange[1]!==1.8||a.options.points||a.options.line!=='#853694')throw Error('Restore');
  compare(a.summary.curve,ref.legacyL1);
  compare(plots.find(w=>w!==a).summary.curve,ref.robust);
  return {pairs:page.total,curves:3,grid:summary.curve.length,keys:[row.source,row.target],restored:2};
}
module.exports={distplot};
