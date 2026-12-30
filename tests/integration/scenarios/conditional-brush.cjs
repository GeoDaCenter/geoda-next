// Old GeoDa, ChicagoCCA, conditional map, bottom right. Circle includes
// all four communities. The line crosses 66, 71, 49 and misses 43.
async function conditionalBrush({call,toolbar,menu,drive,capture}){
  const epoch=await require('./classic-menus.cjs').sample(toolbar,call,'ChicagoCCA');
  if(menu)await toolbar(()=>localStorage.setItem('geoda-next.language','zh'));
  const state=()=>call('geoda_workspace_state',{});
  const {view}=await call('geoda_view_open',{epoch,kind:'conditional',facet:'map',fields:['TOT_POP','WHITE','UNEMP'],
    hm:'geoquantile',hk:3,vm:'geoquantile',vk:3,theme:'box15',shape:'circle'});
  const {id}=view;
  const {rows}=await call('geoda_analysis_rows',{epoch,id});
  const table=await call('geoda_table_read',{epoch,fields:['area_num_1'],limit:100});
  const ids=new Map(table.rows.map(r=>[r.key,Number(r.values[0])]));
  const codes=keys=>keys.map(k=>ids.get(k)).sort((a,b)=>a-b).join();
  const last=rows.filter(r=>r.cell===9);
  if(rows.length!==77||codes(last.map(r=>r.key))!=='43,49,66,71'||last.find(r=>ids.get(r.key)===66).category!==6)
    throw Error(JSON.stringify(last));
  const center=n=>last.find(r=>ids.get(r.key)===n).canvasCenter;
  const [x,y]=center(66),[a,b]=center(49);
  const size=Math.max(...last.map(r=>Math.hypot(r.canvasCenter[0]-x,r.canvasCenter[1]-y)))+3;
  const cases=[
    ['circle',[x,y,x+size,y],'43,49,66,71'],
    ['line',[x-(a-x)*.2,y-(b-y)*.2,a+(a-x)*.2,b+(b-y)*.2],'49,66,71'],
    ['rectangle',[x+5,y+5,x-5,y-5],'66']
  ];
  const check=async(expected)=>{
    for(let i=0;i<180;i++){
      const s=await state();if(codes(s.selectedKeys)===expected)return s;
      await new Promise(r=>setTimeout(r,20));
    }
    throw Error('Expected '+expected+' got '+codes((await state()).selectedKeys));
  };
  const output=[];
  for(const [shape,bounds,expected] of cases){
    if(shape!=='circle')await call('geoda_view_update',{epoch,id,shape});
    const revision=(await state()).revision;
    const out=await call('geoda_conditional_map_select',{epoch,id,revision,shape,bounds,mode:'replace'});
    if(codes(out.selectedKeys)!==expected||out.selectedCount!==out.matched)throw Error(JSON.stringify({shape,last,out,codes:codes(out.selectedKeys)}));
    const stale=await call('geoda_conditional_map_select',{epoch,id,revision,shape,bounds,mode:'toggle'}).then(()=>true,()=>false);
    if(stale)throw Error('Stale brush');
    await call('geoda_conditional_map_select',{epoch,id,revision:out.revision,shape,bounds,mode:'subtract'});
    await check('');
    const input=await drive('study',async step=>{
      const root=document.querySelector('.m20'),svg=root.querySelector('svg[data-micromap]');
      const fire=(type,x,y)=>{
        const pt=new DOMPoint(x,y).matrixTransform(svg.getScreenCTM());
        svg.dispatchEvent(new PointerEvent(type,{bubbles:true,button:0,pointerId:5,clientX:pt.x,clientY:pt.y}));
      };
      const xy=JSON.parse(step.split(':')[1]);
      fire('pointerdown',xy[0],xy[1]);fire('pointermove',xy[2],xy[3]);fire('pointerup',xy[2],xy[3]);
      await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
      return svg.querySelector('[data-brush]')?.tagName;
    },'conditionalBrush255:'+JSON.stringify(bounds));
    if(input!==(shape==='rectangle'?'rect':shape))throw Error('Brush '+input);
    await check(expected);
    if(capture&&shape==='line')await capture('line','.m20-map');
    output.push([shape,expected]);
  }
  return {canvas:view.summary.canvas,output};
}
module.exports={conditionalBrush};
