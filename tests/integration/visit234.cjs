// Vol I §5.4, selection at the edge of a cartogram disk.
async function cartBrush({call,toolbar,drive,menu,capture}){
  const epoch=await require('./visit145.cjs').sample(toolbar,call,'ChicagoCCA');
  if(menu)await toolbar(()=>localStorage.setItem('geoda-next.language','zh'));
  const state=()=>call('geoda_workspace_state',{});
  const wait=async f=>{
    for(let i=0;i<400;i++){if(await f())return;await new Promise(r=>setTimeout(r,25))}
    throw Error(String(f)+' '+JSON.stringify(await state()).slice(0,190));
  };
  const {view}=await call('geoda_view_open',{epoch,kind:'cartogram',fields:['TOT_POP','2010_POP']});
  const {id}=view;
  const {rows}=await call('geoda_analysis_rows',{epoch,id});
  if(rows.length!==77||view.summary.legend.map(e=>e.count).join()!=='0,19,19,20,18,1')throw Error('Wrong classic legend');
  const slot=rows.reduce((best,row,i)=>row.circle.radius>rows[best].circle.radius?i:best,0);
  const {x,y,radius:r}=rows[slot].canvasCircle;
  const target=rows[slot].key;
  const bounds=[x+r*.5,y-r*.25,x+r*.8,y+r*.25];
  const region=async(shape,bounds,mode,revision)=>
    call('geoda_cartogram_select',{epoch,id,shape,bounds,mode,revision:revision??(await state()).revision});
  const revision=(await state()).revision;
  const disk=await region('circle',[x+r*1.25,y,x+r*.75,y],'replace');
  if(!disk.selectedKeys.includes(target))throw Error('Disk');
  let stale=false;
  try{await region('line',bounds,'toggle',revision)}catch{stale=true}
  if(!stale)throw Error('Old revision');
  const line=await region('line',bounds,'replace');
  if(line.selectedKeys.join()!==String(target))throw Error('Line');
  const clear=await region('rectangle',bounds,'subtract');
  if(clear.selectedCount)throw Error('Corner');
  const reverse=await region('rectangle',[bounds[2],bounds[3],bounds[0],bounds[1]],'replace');
  if(reverse.selectedKeys.join()!==String(target))throw Error('Rectangle');
  await region('circle',[x,y,x,y],'toggle');
  await wait(async()=>!(await state()).selectedCount);
  async function interact(step){
    const root=document.querySelector('[data-study=cartogram]'),q=s=>root.querySelector(s);
    const wait=async f=>{
      for(let i=0;i<350;i++){if(f())return;await new Promise(r=>setTimeout(r,25))}
      throw Error(String(f)+' '+root.innerText.slice(-160));
    };
    const svg=q('svg[data-panel]'),tools=[...root.querySelectorAll('[data-cart-tool]')];
    const circles=[...svg.querySelectorAll('circle[data-slot]')];
    const el=circles.sort((a,b)=>b.r.baseVal.value-a.r.baseVal.value)[0];
    const send=(type,x,y)=>{
      const p=new DOMPoint(x,y).matrixTransform(svg.getScreenCTM());
      svg.dispatchEvent(new PointerEvent('pointer'+type,{bubbles:true,pointerId:6,button:0,
        buttons:type==='up'?0:1,clientX:p.x,clientY:p.y}));
    };
    const context=()=>svg.dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,cancelable:true,clientX:230,clientY:70}));
    const x=el.cx.baseVal.value,y=el.cy.baseVal.value,r=el.r.baseVal.value;
    if(step==='map'){
      q('[data-cart-tool=invert]').click();
      await wait(()=>root.dataset.count==='76');
      q('[data-cart-tool=invert]').click();
      await wait(()=>root.dataset.count==='1');
      context();
      await wait(()=>q('[data-cart-selection]:enabled'));
      q('[data-cart-selection]').click();
      return;
    }
    await wait(()=>root.dataset.count==='0');
    if(tools.length!==7||tools[2].title!==(window.study?'放大':'Zoom In'))throw Error('Toolbar');
    const fill=el.getAttribute('fill');
    if(window.study&&!root.innerText.includes('倍数=1.5'))throw Error('Missing translation');
    send('down',x,y);send('up',x,y);
    await wait(()=>el.dataset.selected==='true');
    send('down',x,y);send('up',x,y);
    await wait(()=>el.dataset.selected==='false');
    for(const shape of ['rectangle','circle','line']){
      if(shape!=='rectangle'){
        context();
        await wait(()=>q('[data-submenu="Selection Shape"]'));
        q('[data-submenu="Selection Shape"]').click();
        await wait(()=>q('[data-lisa-shape='+shape+']'));
        q('[data-lisa-shape='+shape+']').click();
        await wait(()=>!q('.lisa-actions:not([hidden])'));
      }
      send('down',x+.5*r,y-.25*r);send('move',x+.8*r,y+.25*r);send('up',x+.8*r,y+.25*r);
      await wait(()=>el.dataset.selected==='true'&&!!q('[data-brush]'));
      if(el.getAttribute('fill')!==fill||q('[data-brush]').getAttribute('fill')!=='none')throw Error('Covered selection');
      if(shape!=='line'){
        svg.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true}));
        await wait(()=>root.dataset.count==='0');
      }
    }
    return tools.map(t=>t.title);
  }
  const titles=await drive('study',interact,'cartBrush234');
  await wait(async()=> (await state()).selectedKeys.join()===String(target));
  if(capture)await capture('line');
  await drive('study',interact,'map');
  await drive('table',async()=>{
    const q=s=>document.querySelector(s);
    for(let i=0;i<350;i++){
      if(q('#selection-field')&&q('#selection-tool')?.dataset.ready==='true'){
        const el=q('#selection-field');
        Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(el,'CART_HIT');
        el.dispatchEvent(new Event('input',{bubbles:true}));
        await new Promise(requestAnimationFrame);
        q('#selection-apply').click();
        for(let j=0;j<420;j++){
          if(q('[data-column="CART_HIT"]'))return;
          await new Promise(r=>setTimeout(r,25));
        }
        throw Error('Indicator write '+q('#selection-tool')?.innerText);
      }
      await new Promise(r=>setTimeout(r,25));
    }
    throw Error('Indicator missing');
  },'indicator');
  await wait(async()=>(await state()).epoch!==epoch);
  const result=await call('geoda_table_read',{epoch:(await state()).epoch,fields:['CART_HIT'],limit:100});
  if(result.rows.length!==77||result.rows.some(row=>row.values[0]!==Number(row.key===target)))throw Error('Indicator');
  return {target,titles,disk:disk.matched,line:line.matched,inverted:76,verified:result.rows.length};
}
module.exports={cartBrush};
