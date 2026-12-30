async function significanceBands({call,toolbar,menu,drive,capture}){
  const epoch=await require('./classic-menus.cjs').sample(toolbar,call,'Oaxaca');
  if(menu)await toolbar(()=>localStorage.setItem('geoda-next.language','zh'));
  const {view:main}=await call('geoda_view_open',{epoch,kind:'lisa26',fields:['peduc_20'],weights:'',cluster:true,significance:true,permutations:999,seed:123456789,ranges:6});
  async function wait(cutoff){
    let parent,child;
    for(let i=0;i<350;i++){
      const {windows}=await call('geoda_workspace_state',{});
      parent=windows.find(w=>w.id===main.id);
      child=windows.find(w=>w.role==='significance'&&w.sourceId===main.id);
      if(parent?.ready&&child?.ready&&parent.summary.cutoff===cutoff&&child.summary.cutoff===cutoff&&parent.summary.cuts.join()===child.summary.cuts.join()){
        if([parent,child].some(w=>w.summary.permutationFloor!==.001))throw Error('Missing permutation floor');
        return {parent,child};
      }
      await new Promise(r=>setTimeout(r,20));
    }
    throw Error(JSON.stringify([parent?.summary?.cuts,child?.summary,cutoff]));
  }
  const {child:{id}}=await wait(.05);
  const map=page=>call('geoda_lisa_map',{epoch,id,map:'significance',output:'rows',page});
  const initial=await map(0);
  const run=fn=>drive('study',fn,'significanceBands465');
  await run(async()=>{
    const q=s=>document.querySelector('[data-linked-lisa] '+s);
    const click=async s=>{for(let i=0;i<300;i++){if(q(s)){q(s).click();return}await new Promise(r=>setTimeout(r,20))}throw Error(s)};
    await click('[data-lisa-trigger]');await click('[data-submenu=filter]');await click('[data-custom-inference]');
    const sel='[data-linked-inference] input[type=number]';
    for(let i=0;i<200&&!q(sel);i++)await new Promise(r=>setTimeout(r,20));
    const input=q(sel);
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(input,'0.025');
    input.dispatchEvent(new Event('input',{bubbles:true}));
    await click('[data-linked-inference] button[type=submit]');
  });
  const {parent}=await wait(.025),custom=await map(0);
  if(custom.legend.length!==2||custom.legend[1].threshold!==.025||custom.legend[1].color!==initial.legend[1].color||
    parent.summary.cuts.length!==2||parent.summary.cuts[1]!==parent.summary.significant)throw Error(JSON.stringify(custom.legend));
  const rows=[...custom.rows];
  for(let i=1;i<6;i++)rows.push(...(await map(i)).rows);
  if(rows.length!==570||rows.some(r=>r.category!==Number(r.p<=.025))||initial.rows.some((r,i)=>r.p!==rows[i].p))
    throw Error('Custom inference must only reclassify');
  if(capture)await capture('custom','[data-linked-lisa]');
  await call('geoda_view_update',{epoch,id,threshold:.01});
  const {parent:filtered}=await wait(.01),preset=await map(0);
  if(preset.legend.length!==3||preset.legend[1].color!==initial.legend[2].color||preset.legend[2].color!==initial.legend[3].color||
    filtered.summary.legends.significance[1].paletteIndex!==2||preset.legend[1].threshold!==.01||
    preset.rows.some((r,i)=>r.p!==initial.rows[i].p||r.category!==Number(r.p<=.01)+Number(r.p<=.001)))throw Error(JSON.stringify(preset.legend));
  await run(async()=>{
    const q=s=>document.querySelector('[data-linked-lisa] '+s);
    const click=async s=>{for(let i=0;i<300;i++){if(q(s)){q(s).click();return}await new Promise(r=>setTimeout(r,20))}throw Error(s)};
    await click('[data-lisa-trigger]');await click('[data-submenu=filter]');await click('[data-threshold="0.0001"]');
  });
  const {child}=await wait(.0001);
  if(child.summary.cuts.join()!=='570'||(await map(0)).legend.length!==1)throw Error('Unattainable level');
  if(capture)await capture('floor','[data-linked-lisa]');
  return checkBands({initial:initial.legend.map(r=>r.n),custom:parent.summary.cuts,preset:filtered.summary.cuts,floor:child.summary.cuts});
}
// Oaxaca peduc_20, first-order Queen, 999 permutations in classic GeoDa.
function checkBands(result){
  const expected={initial:[382,92,57,39],custom:[431,139],preset:[474,57,39],floor:[570]};
  for(const [key,v] of Object.entries(expected))if(result[key].join()!==v.join())throw Error(key+' differs from GeoDa');
  return result;
}
module.exports={significanceBands};
