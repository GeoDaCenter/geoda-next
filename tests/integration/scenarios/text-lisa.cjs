async function textLisa({call,toolbar,menu,drive,capture}){
  const start=await require('./classic-menus.cjs').sample(toolbar,call,'Oaxaca');
  const state=()=>call('geoda_workspace_state',{});
  const wait=async f=>{
    for(let i=0;i<400;i++){
      const r=await f();if(r)return r;
      await new Promise(r=>setTimeout(r,25));
    }
    throw Error(String(f));
  };
  const epoch=start;
  const {view:parent}=await call('geoda_view_open',{epoch,kind:'lisa26',fields:['p_PHA10'],cluster:true,significance:false});
  await drive('study',async()=>{
    const q=s=>document.querySelector(s);
    const wait=async f=>{for(let i=0;i<200;i++){if(f())return;await new Promise(r=>setTimeout(r,20))}throw Error(String(f))};
    const set=(s,v)=>{q(s).value=v;q(s).dispatchEvent(new Event('change',{bubbles:true}))};
    q('[data-lisa-trigger]').click();
    await wait(()=>q('#lisa26-conditional'));q('#lisa26-conditional').click();
    await wait(()=>q('[data-lisa-variables]'));
    set('#lisa26-Horizontal','mun_name');await wait(()=>q('#lisa26-Horizontal-method').value==='unique');
    if(!q('#lisa26-Horizontal-method').disabled)throw Error('Text method');
    set('#lisa26-Vertical','Region');await wait(()=>q('#lisa26-Vertical-method'));
    q('#lisa26-split').click();
  },'textLisa305');
  const {id}=await wait(async()=>(await state()).windows.find(w=>w.role==='conditionalLisa'&&w.ready));
  const read=(cell)=>call('geoda_lisa_map',{epoch,id,map:'cluster',output:'rows',cell});
  const first=await read(0);
  const {cols,rows,groups,axes,sheet}=first.conditional;
  if(cols!==570||rows!==3||!axes[0].text||axes[0].labels[0]!=='Abejones'||sheet.pages!==143||
      groups.reduce((s,g)=>s+g.total,0)!==570)throw Error(JSON.stringify({cols,rows,sheet}));
  const last=groups.find(g=>g.cell%570===569&&g.total);
  if(!last.label.includes('Zimatlán de Álvarez')||last.cell<569)throw Error(last.label);
  await drive('study',async()=>{
    const q=s=>document.querySelector('[data-conditional-lisa] '+s);
    const wait=async f=>{for(let i=0;i<100;i++){if(f())return;await new Promise(r=>setTimeout(r,20))}throw Error(String(f))};
    q('[data-lisa-trigger]').click();await wait(()=>q('[data-submenu=h]'));
    if(!q('[data-submenu=h]').disabled||q('[data-submenu=v]').disabled)throw Error('Menu for text variable');
    q('[data-lisa-trigger]').click();await wait(()=>q('[data-sheet-next]'));
    q('[data-sheet-next]').click();await wait(()=>q('[data-lisa-sheet="1"]'));
    const select=q('[data-sheet-picker]');select.value=142;select.dispatchEvent(new Event('change',{bubbles:true}));
    await wait(()=>q('[data-sheet-next]').disabled);
    if(q('.lisa-facets').children.length!==6)throw Error('Final sheet');
    const b=[...q('.lisa-facets').querySelectorAll('[data-lisa-bin]')].find(b=>Number(b.dataset.lisaBin)%570===569&&b.textContent==='1');
    b.click();await wait(()=>b.dataset.selected==='1');
  },'conditionalBins302');
  if(capture)await capture('last','[data-conditional-lisa]');
  const response=await read(last.cell);
  if(response.matches!==1||!response.rows[0].selected||response.conditional.sheet.left!==568)throw Error('Lost cell');
  const png=await call('geoda_lisa_map',{epoch,id,map:'cluster',output:'png'});
  if(png.width!==1600||!png.base64)throw Error('Sheet export');
  if(await call('geoda_view_update',{epoch,id,hm:'geoequal'}).then(()=>true,()=>false))throw Error('Numeric text classification');
  return {cols,rows,cell:last.cell,sheet:response.conditional.sheet};
}
module.exports={textLisa};
