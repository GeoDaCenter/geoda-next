// Vol I §2.5.4.1. Old GeoDa at 1200×800 backing pixels, Oaxaca.
async function mapBrush({call,toolbar,menu}){
  const epoch=await require('./classic-menus.cjs').sample(toolbar,call,'Oaxaca');
  const state=()=>call('geoda_workspace_state',{});
  let {revision}=await state();
  const start=revision,counts=[];
  const drag=[.81602,.510766,.984981,.743278];
  const spatial=async(shape,bounds,total,shift=false)=>{
    const r=await call('geoda_spatial_select',{epoch,revision,shape,bounds,shift});
    if(r.total!==total||r.selectedCount!==total)throw Error(shape+' '+JSON.stringify(r).slice(0,200));
    revision=r.revision;
    counts.push(total);
  };
  await spatial('rectangle',drag,4);
  const {rows}=await call('geoda_table_read',{epoch,fields:['ID'],selectedOnly:true,limit:8});
  const ids=rows.map(r=>r.values[0]).sort();
  if(ids.join()!=='20066,20265,20505,20525')throw Error('Linked rows '+ids);
  await spatial('circle',drag,42);
  await spatial('line',drag,0);
  const a=[.891,.5825,.891,.5825],b=[.443,.061,.443,.061];
  await spatial('rectangle',a,1);
  await spatial('rectangle',b,2,true);
  await spatial('rectangle',b,1,true);
  await spatial('rectangle',a,0);
  for(const x of [{revision:start},{bounds:[0,0,1.1,1]}]){
    let rejected=false;
    try{await call('geoda_spatial_select',{epoch,revision,shape:'rectangle',bounds:drag,...x})}
    catch{rejected=true}
    if(!rejected||(await state()).revision!==revision)throw Error('Invalid brush accepted');
  }
  if(menu){
    const choose=[];
    const items=require('../../../apps/shared/brush-menu.ts').popupTemplate({map:true,shape:'circle',profiles:[{title:'Circle'}]},id=>choose.push(id),'zh');
    const sub=items[0].submenu;
    if(items[0].label!=='选择形状'||sub.map(s=>s.label).join()!=='矩形,圆形,线段'||!sub[1].checked||
      !items.some(it=>it.submenu?.some(s=>s.id==='brush-custom-0'&&s.label==='Circle')))throw Error('Popup labels');
    sub[2].click();
    if(choose[0]!=='line')throw Error('Popup dispatch');
  }else await toolbar(async()=>{
    const q=s=>document.querySelector(s);
    const wait=async f=>{
      for(let i=0;i<200;i++){if(f())return;await new Promise(r=>setTimeout(r,25))}
      throw Error(String(f)+' '+q('.map-selection')?.innerText);
    };
    const el=q('.plot.map');
    await wait(()=>el?.fit?.[0]>0);
    for(const [shape,count] of [['rectangle',4],['circle',42],['line',0]]){
      el.dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,button:2}));
      await wait(()=>q('#brush-'+shape));
      q('#brush-'+shape).click();
      await wait(()=>el.dataset.selectionShape===shape);
      const r=el.getBoundingClientRect(),[w,h]=el.fit;
      const send=(type,x,y)=>el.dispatchEvent(new PointerEvent(type,{bubbles:true,button:0,pointerId:4,
        clientX:r.left+(r.width-w)/2+x*w,clientY:r.top+(r.height-h)/2+y*h}));
      send('pointerdown',.81602,.510766);
      send('pointermove',.984981,.743278);
      send('pointerup',.984981,.743278);
      await wait(()=>q('.map-selection strong').textContent.startsWith(count+' /'));
    }
    for(const n of [570,0]){
      q('#layer-invert').click();
      await wait(()=>q('.map-selection strong').textContent.startsWith(n+' /'));
    }
  });
  revision=(await state()).revision;
  for(const total of [570,0]){
    const r=await call('geoda_selection_tool',{epoch,revision,mode:'invert'});
    if(r.total!==total||r.selectedCount!==total||r.before!==570-total)throw Error('Invert '+r.total);
    counts.push(total);revision=r.revision;
  }
  return {counts,ids};
}
module.exports={mapBrush};
