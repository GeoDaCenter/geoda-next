async function histClick({menu,toolbar,drive,call,capture}){
  const epoch=await require('./classic-menus.cjs').sample(toolbar,call,'Oaxaca');
  if(menu)await toolbar(()=>localStorage.setItem('geoda-next.language','zh'));
  const state=()=>call('geoda_workspace_state',{});
  const {view}=await call('geoda_view_open',{epoch,kind:'HISTOGRAM',fields:['ppov_20'],intervals:12,binColumns:true});
  const bins=view.summary.bins;
  const expected=[5,10,12,12,23,28,33,53,70,88,110,126];
  const sd=[-2.949,-2.569,-2.190,-1.810,-1.430,-1.051,-.671,-.292,0,.088,.468,.847];
  if(bins.length!==12||bins.some((b,i)=>b.count!==expected[i]||Math.abs(b.sdDistance-sd[i])>.00051)||
     bins.slice(8).map(b=>b.color).join()!=='#cab2d6,#6a3d9a,#a6cee3,#1f78b4')throw Error(JSON.stringify(bins.slice(8)));
  const result=await drive('study',async()=>{
    const q=s=>document.querySelector('.d19 '+s);
    const wait=async f=>{
      for(let i=0;i<400;i++){if(f())return;await new Promise(r=>setTimeout(r,20))}
      throw Error(String(f)+' '+q('.xp-caption')?.innerText+' '+q('canvas')?.dataset.selected);
    };
    await wait(()=>q('[data-bin-column="12"]')&&q('canvas').dataset.visible==='570');
    const canvas=q('canvas[data-layer=fallback]');
    const fire=(type,index,shiftKey=false)=>{
      const b=canvas.getBoundingClientRect();
      const x=b.left+63+(b.width-63-24)*(index-.5)/12,y=b.bottom-68;
      canvas.dispatchEvent(new PointerEvent(type,{button:0,pointerId:238,bubbles:true,clientX:x,clientY:y,shiftKey}));
    };
    const click=async(i,n,shift=false)=>{
      fire('pointerdown',i,shift);fire('pointerup',i,shift);
      await wait(()=>+canvas.dataset.selected===n);
    };
    fire('pointermove',12);
    await wait(()=>q('.xp-caption').textContent.includes('22.1%'));
    await click(12,126);
    await wait(()=>/126 (selected|条已选)/.test(q('.xp-caption').textContent));
    const text=q('.xp-caption').textContent;
    await click(11,236,true);await click(12,110,true);await click(11,0);
    q('[data-bin-column="9"]').click();await wait(()=>+canvas.dataset.selected===70);
    q('[data-bin-column="9"]').click();await wait(()=>+canvas.dataset.selected===0);
    return text;
  },'histClick238');
  if(!result.includes(menu?'条已选':'selected'))throw Error(result);
  const act=async(categories,mode)=>call('geoda_class_select',{epoch,id:view.id,revision:(await state()).revision,categories,mode});
  const first=await act([12],'click');
  await call('geoda_selection',{epoch,revision:first.revision,mode:'replace',keys:first.selectedKeys.slice(0,3)});
  const seen=[(await act([12],'click')).selectedCount,(await act([11],'shiftClick')).selectedCount,
    (await act([12],'shiftClick')).selectedCount,(await act([11],'click')).selectedCount];
  if(seen.join()!=='126,236,110,0')throw Error('Click '+seen);
  let rejected=false;try{await act([1,2],'click')}catch{rejected=true}
  if(!rejected)throw Error('Multiple clicks');
  if(capture)await capture('histogram-12','.d19[data-explore=HISTOGRAM]');
  if(capture)await drive('study',async()=>{
    const q=s=>document.querySelector('.d19 '+s);
    q('canvas').dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,button:2,cancelable:true}));
    await new Promise(requestAnimationFrame);
    q('[data-submenu="Save & Export"]').click();
    await new Promise(requestAnimationFrame);
    const image=q('.lisa-actions div:not([hidden]) button:last-child');
    if(!image?.textContent.includes('图像'))throw Error('Missing image command '+image?.textContent);
    image.click();
    await new Promise(requestAnimationFrame);
    q('.image-dimensions button[type=submit]').click();
  },'histClick238');
  return {result,seen,counts:bins.map(b=>b.count)};
}
module.exports={histClick};
