// Add the largest classic preset to a new cartogram, then restore that total.
async function cartImprove({call,toolbar,drive,menu,capture,save,reopen}){
  const epoch=await require('./classic-menus.cjs').sample(toolbar,call,'ChicagoCCA');
  if(menu)await toolbar(()=>localStorage.setItem('geoda-next.language','zh'));
  const wait=async f=>{
    for(let i=0;i<900;i++){if(await f())return;await new Promise(r=>setTimeout(r,20))}
    throw Error(String(f));
  };
  const state=()=>call('geoda_workspace_state',{});
  const current=async()=> (await state()).windows.find(w=>w.kind==='cartogram'&&w.ready);
  const {view}=await call('geoda_view_open',{epoch,kind:'cartogram',fields:['TOT_POP','2010_POP']});
  const read=async(epoch,id)=>(await call('geoda_analysis_rows',{epoch,id})).rows;
  const before=await read(epoch,view.id);
  await call('geoda_cartogram_select',{epoch,id:view.id,bounds:[310,250,409,309],shape:'rectangle',
    mode:'replace',revision:(await state()).revision});
  const keys=(await state()).selectedKeys;
  if(!keys.length||keys.length===77)throw Error('No partial selection');
  async function improve(step){
    const root=document.querySelector('[data-study=cartogram]'),q=s=>root.querySelector(s);
    const wait=async f=>{
      for(let i=0;i<700;i++){if(f())return;await new Promise(r=>setTimeout(r,24))}
      throw Error(String(f)+' '+root.innerText.slice(-180));
    };
    await wait(()=>q('svg[data-panel]'));
    const width=q('svg[data-panel]').getBoundingClientRect().width;
    q('svg[data-panel]').dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,cancelable:true,clientX:210,clientY:80}));
    await wait(()=>q('[data-submenu="Improve Cartogram"]'));
    q('[data-submenu="Improve Cartogram"]').click();
    await wait(()=>q('.lisa-actions [data-extra="20000"]'));
    const presets=Array.from(root.querySelectorAll('.lisa-actions [data-extra]'),b=>+b.dataset.extra);
    if(presets.join()!=='100,500,1000,5000,10000,20000')throw Error('Presets');
    q('.lisa-actions [data-extra="20000"]').click();
    await wait(()=>q('#cartogram-stop'));
    if(Math.abs(width-q('svg[data-panel]').getBoundingClientRect().width)>1||!q('aside').hidden)
      throw Error('Improve moved the plot');
    // Measure the batch outstanding at the click, excluding completed work.
    const atClick=q('progress').value;
    if(step==='map')q('#cartogram-stop').click();
    await wait(()=>!q('#cartogram-stop'));
    if(q('[role=alert]'))throw Error(q('[role=alert]').innerText);
    return {total:Number(q('[data-iterations]').dataset.iterations),atClick};
  }
  const {total}=await drive('study',improve,'cartImprove235');
  if(total!==20100)throw Error('Wrong total '+total);
  await wait(async()=>(await current())?.summary.iterations===total);
  if((await state()).selectedKeys.join()!==keys.join())throw Error('Lost selection');
  const after=await read(epoch,view.id);
  if(!after.some((row,i)=>Math.abs(row.circle.x-before[i].circle.x)>1e-7)||
    after.some((row,i)=>row.key!==before[i].key||row.value!==before[i].value||row.circle.radius!==before[i].circle.radius))
    throw Error('Size or color changed');
  if(capture)await capture('improved');
  await save(wait);
  await toolbar(()=>{document.querySelector('[data-tool=CLOSE]').click();document.querySelector('.close-workspace [value=close]').click()});
  await wait(()=>toolbar(()=>!!document.querySelector('[data-tool=OPEN]:enabled')));
  await reopen();
  await wait(()=>toolbar(()=>!!document.querySelector('[data-tool=TABLE]:enabled')));
  await wait(current);
  const restored=await current(),next=await state();
  if(restored.summary.iterations!==total||restored.id===view.id||next.selectedKeys.join()!==keys.join())throw Error('Restore');
  const replay=await read(next.epoch,restored.id);
  const error=Math.max(...after.map(({circle},i)=>Math.hypot(circle.x-replay[i].circle.x,circle.y-replay[i].circle.y)));
  if(!(error<1e-6))throw Error('Drift '+error);
  const {atClick,total:stopped}=await drive('study',improve,'map');
  if(atClick<total||stopped<atClick||stopped>atClick+500||stopped===total+20000)
    throw Error('Stop after current batch '+atClick+' -> '+stopped);
  return {total,selected:keys.length,restored:replay.length,error,atClick,stopped};
}
module.exports={cartImprove};
