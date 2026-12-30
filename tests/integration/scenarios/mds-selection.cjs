async function mdsSelection({call,toolbar,drive,clipboardProbe,capture}){
  const epoch=await require('./classic-menus.cjs').sample(toolbar,call,'ChicagoCCA');
  if(clipboardProbe)await toolbar(()=>localStorage.setItem('geoda-next.language','zh'));
  const state=()=>call('geoda_workspace_state',{});
  const {view:{id}}=await call('geoda_view_open',{epoch,kind:'mds',fields:['TOT_POP','WHITE','UNEMP'],point:'#1551db'});
  const keys=(await call('geoda_analysis_rows',{epoch,id,limit:22})).rows.map(row=>row.key);
  await call('geoda_selection',{epoch,revision:(await state()).revision,mode:'replace',keys});
  const command=()=>call('geoda_plot_image',{epoch,id});
  const png=await command();
  if(png.width!==1530||png.height!==1566||!png.base64.startsWith('iVBOR'))throw Error('PNG '+png.width+' x '+png.height);
  const interact=step=>drive('study',async step=>{
    const q=s=>document.querySelector('.atool '+s);
    const wait=async f=>{for(let i=0;i<300;i++){
      if(f())return;
      await new Promise(r=>setTimeout(r,20));
    }throw Error(String(f)+' '+q('[role=alert]')?.innerText)};
    const plot='[data-embedding-plot]';
    await wait(()=>q(plot));
    const open=async page=>{
      q(plot).dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,button:2,cancelable:true}));
      const item='[data-submenu="'+page+'"]';
      await wait(()=>q(item));q(item).click();await wait(()=>q('[data-back]'));
    };
    if(step.endsWith(':check')){
      await wait(()=>q('[data-embedding-status="22"]'));
      const marked=[...q(plot).querySelectorAll('circle[opacity="1"]')];
      if(marked.length!==22||marked.some(c=>c.getAttribute('fill')!=='none'||c.getAttribute('stroke')!=='#1551db'))
        throw Error('Selection style '+marked.length);
      q(plot).scrollIntoView({block:'center'});
      return;
    }
    if(step.endsWith(':hide')){
      await open('View');
      q('[data-embedding-toggle=status]').click();
      await wait(()=>!q('[data-embedding-status]'));
      return;
    }
    await open('Save & Export');
    if(step.endsWith(':save')){
      q('[data-embedding-selection]').click();
      return;
    }
    const images=[];
    if(!window.study)Object.defineProperty(navigator,'clipboard',{configurable:true,value:{
      async write([item]){
        const image=await createImageBitmap(await item.getType('image/png'));
        images.push([image.width,image.height]);image.close();
      }
    }});
    try{
      q('[data-copy-plot]').click();
      if(!window.study)await wait(()=>images.length===1);
      return images;
    }finally{if(!window.study)delete navigator.clipboard}
  },'mdsSelection260:'+step);
  await interact('check');
  if(capture)await capture('mds-selected');
  const copy=()=>interact('copy');
  const copied=await (clipboardProbe?clipboardProbe(copy,1):copy());
  if(String(copied)!==[png.width,png.height].join())throw Error('Copy '+copied);
  await interact('hide');
  if((await state()).windows.find(v=>v.id===id).options.status!==false)throw Error('Status not recorded');
  await call('geoda_view_update',{epoch,id,status:true});
  await interact('save');
  await drive('table',async()=>{
    const q=s=>document.querySelector('#selection-'+s);
    for(let i=0;i<420;i++){
      if(q('field')&&q('tool')?.dataset.ready==='true'){
        if(q('field').value!=='SELECTED'||q('yes').value!=='1'||q('no').value!=='0')throw Error('Default field');
        q('apply').click();
        for(let j=0;j<350;j++){
          if(document.querySelector('[data-column="SELECTED"]'))return;
          await new Promise(r=>setTimeout(r,20));
        }
        throw Error(q('tool')?.innerText||'Write');
      }
      await new Promise(r=>setTimeout(r,25));
    }
    throw Error('Dialog');
  },'indicator');
  const rows=(await call('geoda_table_read',{epoch:(await state()).epoch,fields:['SELECTED'],limit:100})).rows;
  if(rows.length!==77||rows.some(r=>r.values[0]!==Number(keys.includes(r.key))))throw Error('Assignments');
  return {selected:keys.length,rows:rows.length,copied};
}
module.exports={mdsSelection};
