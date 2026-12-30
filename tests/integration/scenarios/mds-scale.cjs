async function mdsScale({menu,call,toolbar,drive,capture,save,reopen}){
  const wait=async f=>{
    for(let i=0;i<400;i++){const v=await f();if(v)return v;await new Promise(r=>setTimeout(r,25))}
    throw Error(String(f));
  };
  const state=()=>call('geoda_workspace_state',{});
  const current=async()=> (await state()).windows.find(w=>w.kind==='mds'&&w.ready);
  const epoch=await require('./classic-menus.cjs').sample(toolbar,call,'Oaxaca');
  const fields=['p_PJOB00','p_PJOB10','p_PJOB20'];
  await call('geoda_time_group',{epoch,name:'Jobs',fields,labels:['2000','2010','2020']});
  if(menu)await toolbar(()=>localStorage.setItem('geoda-next.language','zh'));
  const {view:{id}}=await call('geoda_view_open',{epoch,kind:'mds',fields,power:true,standardization:'z',standard:true});
  const {summary:before}=await wait(current);
  const rows=[];
  for(let offset=0;offset<570;offset+=100)rows.push(...(await call('geoda_analysis_rows',{epoch,id,offset,limit:100})).rows);
  if(rows.length!==570)throw Error('Missing coordinates');
  for(let k=0;k<2;k++){
    const mean=rows.reduce((s,r)=>s+r.coordinates[k],0)/570;
    const scale=Math.sqrt(rows.reduce((s,r)=>s+(r.coordinates[k]-mean)**2,0)/569);
    if(rows.some(r=>Math.abs(r.displayCoordinates[k]-(r.coordinates[k]-mean)/scale)>1e-10))throw Error('Projection');
  }
  const ticks=before.plotAxes.map(axis=>axis.ticks.map(v=>+v.toFixed(2)));
  // Classic starts at the domain minimum. The last tick need not be its maximum.
  // Reflect the Y domain before comparing the old eigenvector orientation.
  const y=before.plotAxes[1];
  const reflected=y.ticks.map(v=>+(v-y.minimum-y.maximum).toFixed(2));
  if(ticks[0].join()!=='-4.2,-2.8,-1.4,0,1.4,2.8'||reflected.join()!=='-4.8,-3.2,-1.6,0,1.6,3.2')throw Error(JSON.stringify({ticks,reflected}));
  const shown=await drive('study',async()=>{
    const q=s=>document.querySelector('.atool '+s);
    const wait=async f=>{
      for(let i=0;i<300;i++){if(f())return;await new Promise(r=>setTimeout(r,20))}
      throw Error(String(f));
    };
    await wait(()=>q('[data-embedding-plot][data-standard=true] circle'));
    const svg=q('[data-embedding-plot]'),point=q('circle[data-slot="0"]');
    const [x,y]=point.dataset.coordinate.split(',').map(Number);
    const cursor=new DOMPoint(+point.getAttribute('cx'),+point.getAttribute('cy')).matrixTransform(svg.getScreenCTM());
    svg.dispatchEvent(new PointerEvent('pointermove',{bubbles:true,clientX:cursor.x,clientY:cursor.y}));
    await wait(()=>q('[data-embedding-hover]').textContent.includes('1 = ('));
    const label=q('[data-embedding-hover]').textContent;
    if(!label.includes([x,y].map(v=>+v.toPrecision(6)).join(', ')))throw Error(label);
    svg.dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,cancelable:true,button:2}));
    await wait(()=>q('.lisa-actions:not([hidden])'));
    q('[data-submenu=Data]').click();
    await wait(()=>q('[data-standardize=true][aria-pressed=true]'));
    q('[data-standardize=false]').click();
    await wait(()=>q('[data-embedding-plot][data-standard=false]')&&!q('[data-embedding-hover]').textContent);
    return {label,values:[x,y]};
  },'mdsScale414');
  if(shown.values.join()!==rows[0].displayCoordinates.join())throw Error('Rendered axes');
  const raw=await wait(async()=>{const w=await current();return w?.options.standard===false&&w});
  if(raw.summary.stress!==before.stress||raw.summary.rank!==before.rank)throw Error('Fit changed');
  await call('geoda_view_update',{epoch,id,standard:true});
  const out=await call('geoda_embedding_save',{epoch,id,indices:[1,2],fields:['MX414','MY414']});
  const table=await call('geoda_table_read',{epoch:out.epoch,fields:out.fields,limit:5});
  if(table.rows.some((row,i)=>row.values.some((v,j)=>Math.abs(v-rows[i].coordinates[j])>1e-10)))throw Error('Saved scaled scores');
  return {ticks,hover:shown.label,n:rows.length,fields:out.fields};
}
module.exports={mdsScale};
