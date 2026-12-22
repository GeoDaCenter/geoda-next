// Private Electron profile or WebMCP test mount. Check resolved paint rather
// than trusting a dark attribute. Keep one live chart while toggling themes.
async function appearance({toolbar,source=toolbar,table=toolbar,drive,call,menu,capture}){
  async function wait(f){
    for(let i=0;i<350;i++){if(await f())return;await new Promise(r=>setTimeout(r,20))}
    throw Error(String(f));
  }
  await wait(()=>toolbar(()=>!!document.querySelector('[data-tool=OPEN]:enabled')));
  await toolbar(()=>document.querySelector('[data-tool=OPEN]').click());
  await wait(()=>source(()=>!!document.querySelector('#connect-source [data-appearance-choice]')));
  const panel=await source(async()=>{
    const picker=document.querySelector('#connect-source [data-appearance-choice]');
    if([...picker.options].map(o=>o.value).join()!=='system,light,dark')throw Error('Theme options');
    picker.value='dark';
    picker.dispatchEvent(new Event('change',{bubbles:true}));
    await new Promise(requestAnimationFrame);
    return ['#connect-source','.co-drop','.co-tabs'].map(s=>{
      const {backgroundColor,color}=getComputedStyle(document.querySelector(s));
      return [s,backgroundColor,color];
    });
  });
  if(capture)await capture('connect');
  for(const [s,bg,fg] of panel)if(+bg.match(/\d+/)[0]>95||+fg.match(/\d+/)[0]<110)throw Error(s+JSON.stringify(panel));
  await wait(()=>toolbar(()=>document.documentElement.dataset.appearance==='dark'));
  await source(()=>document.querySelector('[data-sample=Oaxaca]').click());
  await wait(()=>toolbar(()=>!!document.querySelector('[data-tool=TABLE]:enabled')));
  const state=()=>call('geoda_workspace_state',{});
  const {epoch}=await state();
  await toolbar(()=>document.querySelector('[data-tool=TABLE]').click());
  const row=()=>table(()=>{const r=document.querySelector('tbody tr[data-key]');return r&&getComputedStyle(r).backgroundColor});
  await wait(row);
  const darkRow=await row();
  if(+darkRow.match(/\d+/)[0]>90)throw Error('Light table '+darkRow);
  if(capture)await capture('table');
  const {view}=await call('geoda_view_open',{epoch,kind:'SCATTER',fields:['ppov_20','pfood_20']});
  const chart=()=>drive('study',async()=>{
    for(let n=0;n<200&&!document.querySelector('.s19 [data-regime=All]');n++)
      await new Promise(r=>setTimeout(r,20));
    const area=document.querySelector('.s19 .xp-area');
    const paper=getComputedStyle(area).backgroundColor;
    const slope=document.querySelector('.s19 [data-regime=All]').cells[7].textContent;
    return {paper,slope};
  },'scatter161');
  const before=await chart();
  if(before.paper!=='rgb(20, 29, 39)'||before.slope!=='0.243')throw Error('Plot '+JSON.stringify(before));
  if(capture)await capture('scatter');
  const map=()=>call('geoda_map_state',{});
  await call('geoda_map_legend',{precision:2});
  const automatic=await map();
  if(automatic.legend.background||automatic.legend.map_background)throw Error('Formatting froze the theme');
  await call('geoda_map_legend',{background:'#f6eacc',map_background:'#fffdef'});
  const key=await table(()=>document.querySelectorAll('tbody tr[data-key]')[2].dataset.key);
  await call('geoda_selection',{epoch,revision:(await state()).revision,mode:'replace',keys:[key]});
  await wait(async()=>(await state()).selectedKeys[0]===key);
  await menu('File','preferences');
  await drive('study',async()=>{
    for(let n=0;n<200&&!document.querySelector('.pref128 select');n++)await new Promise(r=>setTimeout(r,20));
    const el=document.querySelector('.pref128 [data-appearance-choice]');
    if(el.value!=='dark')throw Error('Appearance not restored');
    el.value='light';
    el.dispatchEvent(new Event('change',{bubbles:true}));
    await new Promise(requestAnimationFrame);
    if(document.documentElement.dataset.appearance!=='dark')throw Error('Draft escaped');
    document.querySelector('.pref128 button[type=submit]').click();
  },'pref162');
  await wait(()=>toolbar(()=>document.documentElement.dataset.appearance==='light'));
  await wait(async()=>(await row())==='rgb(255, 255, 255)');
  const after=await chart();
  if(after.paper!=='rgb(255, 255, 255)'||after.slope!==before.slope)throw Error('Switch '+JSON.stringify(after));
  const now=await state();
  if(now.epoch!==epoch||!now.windows.some(w=>w.id===view.id))throw Error('Workspace replaced');
  const styled=await map();
  if(now.selectedKeys.length!==1||now.selectedKeys[0]!==key||styled.legend.background!=='#f6eacc'||
      styled.legend.map_background!=='#fffdef'||JSON.stringify(styled.colors)!==JSON.stringify(automatic.colors))
    throw Error('Lost selection, class colors or explicit backgrounds');
  return {panel,darkRow,before,after,selection:key,legend:styled.legend.background,map:styled.legend.map_background};
}
module.exports={appearance};
