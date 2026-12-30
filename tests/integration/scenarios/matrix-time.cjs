async function matrixTime({menu,call,toolbar,drive,capture,save,reopen}){
  const wait=async f=>{
    for(let i=0;i<400;i++){const v=await f();if(v)return v;await new Promise(r=>setTimeout(r,25))}
    throw Error(String(f));
  };
  const state=()=>call('geoda_workspace_state',{});
  const current=async()=> (await state()).windows.find(w=>w.kind==='matrix'&&w.ready);
  let epoch=await require('./classic-menus.cjs').sample(toolbar,call,'Oaxaca');
  const labels=['2000','2010','2020'];
  await call('geoda_time_group',{epoch,name:'p_PJOB',fields:['p_PJOB00','p_PJOB10','p_PJOB20'],labels});
  if(menu)await toolbar(()=>localStorage.setItem('geoda-next.language','zh'));
  await toolbar(()=>document.querySelector('[data-tool=matrix]').click());
  const act=step=>drive('study',async step=>{
    const q=s=>document.querySelector('.mx19 '+s);
    const wait=async f=>{
      for(let i=0;i<300;i++){if(f())return;await new Promise(r=>setTimeout(r,20))}
      throw Error(String(f)+' '+document.querySelector(".mx19")?.innerText.slice(-220));
    };
    if(step.endsWith(':apply')){q('#weights22-save-count').click();return}
    if(step.endsWith(':save')){
      await wait(()=>q('canvas'));
      q('canvas').dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,cancelable:true,clientX:222,clientY:140}));
      await wait(()=>q('[data-matrix-selection]:enabled'));
      q('[data-matrix-selection]').click();
      await wait(()=>q('dialog[data-study-selection][open]')&&q('[data-included]').dataset.included==='1');
      if(q('#weights22-count-field').value!=='SELECTED'||q('[data-count-yes]').value!=='1'||q('[data-count-no]').value!=='0'||q('[data-include-neighbors]').checked)throw Error('Defaults');
      return;
    }
    await wait(()=>q('.mx-dual'));
    const list=q('[data-matrix-control=Variables]'),inc=q('[data-matrix-control=Include]');
    const opts=[...list.options].filter(o=>o.value.startsWith('p_PJOB')).map(o=>o.text);
    if(opts.join()!=='p_PJOB (2000),p_PJOB (2010),p_PJOB (2020)')throw Error('Variable order '+opts);
    for(const f of ['p_PJOB00','p_PJOB20']){
      list.value=f;
      list.dispatchEvent(new Event('change',{bubbles:true}));
      list.dispatchEvent(new MouseEvent('dblclick',{bubbles:true}));
      await wait(()=>Array.from(inc.options,o=>o.value).includes(f));
    }
    q('[data-matrix-done]').click();
    await wait(()=>!q('.mx-dual')&&q('canvas'));
    q('[data-estimates110]').click();
    await wait(()=>q('[data-pair110]')?.textContent.includes('p_PJOB (2020)')&&q('[data-pair110]').textContent.includes('p_PJOB (2000)'));
  },'matrixTime407:'+step);
  await act('pick');
  const check=async()=>{
    const view=await wait(current);
    const {axisLabels,fields,cells}=await call('geoda_matrix_cells',{epoch,id:view.id});
    if(fields.join()!=='p_PJOB00,p_PJOB20'||axisLabels.join()!=='p_PJOB (2000),p_PJOB (2020)'||cells.length!==2||
      cells.some(c=>c.n!==570||Math.abs(c.value-(c.row ? .357 : .299))>.000501||!(c.p<.01)))throw Error(JSON.stringify({axisLabels,fields,cells}));
    return cells.map(c=>c.value);
  };
  const slopes=await check();
  if(capture)await capture('matrix','[data-pair110]');
  await call('geoda_time_seek',{epoch,index:1});
  if((await check()).join()!==slopes.join())throw Error('Shifted fixed periods');
  await save(wait);
  await toolbar(()=>{document.querySelector('[data-tool=CLOSE]').click();document.querySelector('.close-workspace [value=close]').click()});
  await wait(()=>toolbar(()=>!!document.querySelector('[data-tool=OPEN]:enabled')));
  await reopen();
  await wait(()=>toolbar(()=>!!document.querySelector('[data-tool=TABLE]:enabled')));
  epoch=(await state()).epoch;
  if((await check()).join()!==slopes.join())throw Error('Restored different pair');
  const {rows:[{key}]}=await call('geoda_table_read',{epoch,fields:['p_PJOB00'],limit:1});
  await call('geoda_selection',{epoch,revision:(await state()).revision,keys:[key],mode:'replace'});
  await act('save');
  if(capture)await capture('save','[data-study-selection][open]');
  await act('apply');
  const next=await wait(async()=>{
    try{const s=await state();return s.epoch!==epoch&&s}
    catch(e){if(!/StaleEpoch|Workspace is busy/.test(e.message))throw e}
  });
  let total=0,marked=0;
  for(const offset of [0,200,400]){
    const {rows}=await call('geoda_table_read',{epoch:next.epoch,fields:['SELECTED'],offset,limit:200});
    if(rows.some(r=>r.values[0]!==Number(r.key===key)))throw Error('Wrong mask');
    total+=rows.length;
    marked+=rows.filter(r=>r.values[0]).length;
  }
  if(total!==570||marked!==1)throw Error('Wrong counts');
  return {slopes,total,marked};
}
module.exports={matrixTime};
