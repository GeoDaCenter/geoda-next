// Classic258distance.gwt (ChicagoCCA id=area_num_1), 3296 directed weights.
async function mdsBand({call,toolbar,menu,drive,capture}){
  const epoch=await require('./classic-menus.cjs').sample(toolbar,call,'ChicagoCCA');
  if(menu)await toolbar(()=>localStorage.setItem('geoda-next.language','zh'));
  const {view:{id}}=await call('geoda_view_open',{epoch,kind:'mds',fields:['TOT_POP','WHITE','UNEMP'],
    standardization:'z',algorithm:'classic',dimensions:2});
  const bind=args=>call('geoda_embedding_weights',{epoch,id,action:'preview',...args});
  const band=await bind({kind:'band',power:1,idField:'area_num_1',threshold:2});
  if(band.entry.summary.links!==3296||band.entry.params.embedding)throw Error(JSON.stringify(band.entry).slice(0,300));
  const threshold=await drive('study',async()=>{
    const q=s=>document.querySelector('.atool '+s);
    const wait=async f=>{
      for(let i=0;i<480;i++){
        if(q('[data-embedding-modal] [role=alert]'))throw Error(q('[data-embedding-modal]').innerText);
        if(f())return;
        await new Promise(r=>setTimeout(r,25));
      }
      throw Error(String(f)+' '+q('[data-embedding-modal]')?.innerText);
    };
    const set=async(s,v)=>{
      const el=q(s);
      Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el),'value').set.call(el,v);
      el.dispatchEvent(new Event(el.tagName==='SELECT'?'change':'input',{bubbles:true}));
      await wait(()=>q(s)?.value===v);
    };
    await wait(()=>q('[data-embedding-plot]'));
    q('[data-embedding-plot]').dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,cancelable:true,button:2}));
    await wait(()=>q('[data-embedding-menu]'));
    q('[data-embedding-menu]').click();
    await wait(()=>q('[data-embedding-modal][open] [data-threshold]'));
    if(!q('[data-embedding-method=band][aria-pressed=true]')||q('#distance22-source'))throw Error('Distance source');
    const threshold=+q('[data-threshold]').dataset.threshold;
    await set('[data-embedding-id]','area_num_1');
    await set('#distance22-threshold','2');
    q('[data-embedding-inverse]').click();
    await set('[data-embedding-name]','D258');
    return threshold;
  },'mdsBand258');
  if(Math.abs(threshold-1.758255)>5e-7)throw Error('Auto threshold '+threshold);
  if(capture)await capture('mds-distance');
  await drive('study',async()=>{
    document.querySelector('[data-embedding-confirm]').click();
    for(let i=0;i<360;i++){
      const warn=document.querySelector('[data-embedding-modal] [role=alert]');
      if(warn)throw Error(warn.innerText);
      if(document.querySelector('[data-embedding-saved="D258"][data-links="3296"]'))return;
      await new Promise(r=>setTimeout(r,25));
    }
    throw Error('Creating band');
  },'mdsBand258');
  const lines=[];
  for(let i=1;i<=77;i++){
    const row=await call('geoda_weights',{epoch,action:'inspect',name:'D258',key:String(i)});
    if(row.entry.params.source!=='embedding'||row.entry.params.dimensions!==2||row.entry.id!=='area_num_1')throw Error(JSON.stringify(row.entry));
    row.neighbors.forEach((j,k)=>lines.push([i,j,+row.values[k].toPrecision(9)].join(' ')));
  }
  const digest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(lines.sort().join('\n')));
  const hash=Array.from(new Uint8Array(digest),n=>n.toString(16).padStart(2,'0')).join('');
  if(hash!=='c57d9b48ba3e0c3c31f33b64fc81d403e23729a56c2e22e1505f9b8eb3c78b82')throw Error('GWT '+hash+' '+lines.length);
  const before=(await bind({kind:'kernel',k:5,kernel:'triangular',bandwidth:'adaptive'})).entry;
  if(before.summary.links!==462)throw Error('Kernel');
  let bad=false;
  try{await bind({kind:'kernel',power:2})}catch{bad=true}
  if(!bad)throw Error('Mixed parameters');
  await call('geoda_view_update',{epoch,id,dimensions:3,axes:[1,2],angles:[25,45]});
  const saved=await bind({action:'create',kind:'band',name:'Full3D',threshold:2});
  const matrix=await call('geoda_weights',{epoch,action:'inspect',name:saved.active,key:'1'});
  if(matrix.entry.params.dimensions!==3||matrix.entry.summary.links>=lines.length)throw Error('3D projection');
  return {hash,threshold,links:lines.length,allAxes:matrix.entry.summary.links,kernel:before.summary.links};
}
module.exports={mdsBand};
