async function emptyGrid({call,toolbar,menu,table=toolbar,exportPair,capture,reopen}){
  const wait=async(f,label)=>{
    for(let i=0;i<440;i++){if(await f())return;await new Promise(r=>setTimeout(r,38))}
    throw Error('Empty grid '+label);
  };
  await wait(()=>toolbar(()=>!!document.querySelector('[data-tool=OPEN]:enabled')),'startup');
  const state=()=>call('geoda_workspace_state',{});
  const {epoch,empty}=await state();
  if(!empty||epoch!=='empty')throw Error('Need empty workspace');
  const opts={epoch,name:'Standalone339',bounds:[0,0,8,5],rows:10,columns:5,epsg:4326,saveAs:'gpkg',createProject:true};
  for(const bad of [{epoch:'1'},{rows:250000},{bounds:[0,0,0,0]}]){
    let refused=false;
    try{await call('geoda_create_grid',{...opts,...bad})}catch{refused=true}
    if(!refused)throw Error('Bad parameters');
  }
  if(menu){
    await toolbar(()=>localStorage.setItem('geoda-next.language','zh'));
    menu('Tools','table-grid');
  }else{
    await toolbar(()=>document.querySelector('[data-menu=Tools]').click());
    await toolbar(()=>document.querySelector('[data-command=shape]').click());
    await toolbar(()=>document.querySelector('[data-command=table-grid]').click());
  }
  await wait(()=>table(()=>!!document.querySelector('#shape-save')),'menu');
  const title=await table(async()=>{
    const q=s=>document.querySelector(s),tick=()=>new Promise(r=>setTimeout(r,32));
    if(q('#shape-create')||!q('#shape-save:disabled')||!q('input[value=layer]:disabled')||
       q('#shape-rows').value!=='2'||q('#shape-columns').value!=='2')throw Error('Default');
    for(const [n,v] of [[2,'8'],[3,'5']]){
      const input=q('#shape-bound-'+n);
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(input,v);
      input.dispatchEvent(new Event('input',{bubbles:true}));
      await tick();
    }
    q('[value=ascii]').click();await tick();
    if(!q('#shape-rows:disabled')||!q('#shape-bound-2:disabled'))throw Error('ASCII mode');
    const files=new DataTransfer();files.items.add(new File(['4 3 0 0 12 8'],'grid.txt'));
    q('#shape-ascii').files=files.files;q('#shape-ascii').dispatchEvent(new Event('change',{bubbles:true}));
    for(let i=0;i<60&&q('#shape-rows').value!=='4';i++)await tick();
    if(q('#shape-rows').value!=='4'||q('#shape-save').disabled)throw Error('ASCII');
    q('[value=file]').click();await tick();
    if(q('#shape-rows').disabled||!q('#shape-ref'))throw Error('External');
    q('[value=manual]').click();await tick();
    if(q('#shape-bound-2').value!=='8'||q('#shape-rows').value!=='2'||!q('#shape-count').innerText.includes('4'))throw Error('Restore');
    return q('#shape-title').innerText;
  });
  if(title!==(menu?'创建网格':'Creating Grid'))throw Error(title);
  if(capture)await capture('table');
  await table(()=>document.querySelector('#shape-save').click());
  await wait(()=>table(()=>document.querySelector('#export-format')?.value==='shp'),'Save As');
  await table(()=>document.querySelector('#export-cancel').click());
  await wait(()=>table(()=>document.querySelector('#shape-bound-3')?.value==='5'),'Back');
  await table(()=>document.querySelector('#shape-cancel').click());
  await wait(()=>toolbar(()=>!document.querySelector('#shape-dialog')),'closed');
  if(menu)await wait(()=>toolbar(()=>!!document.querySelector('[data-tool=OPEN]:enabled')),'menu');
  const request=await call('geoda_create_grid',opts);
  if(!request.awaitingInput||request.rows!==50)throw Error('Tool');
  await wait(()=>table(()=>document.querySelector('#export-format')?.value==='gpkg'&&!!document.querySelector('#export-project:checked')),'Preset');
  await exportPair(wait,'Standalone339.gpkg');
  if(!(await state()).empty)throw Error('Workspace mutated');
  await table(()=>document.querySelector('#export-cancel').click());
  await wait(()=>table(()=>document.querySelector('#shape-rows')?.value==='10'),'Restore preset');
  await table(()=>document.querySelector('#shape-cancel').click());
  await reopen();
  await wait(()=>toolbar(()=>!!document.querySelector('[data-tool=TABLE]:enabled')),'open project');
  const current=(await state()).epoch;
  const rows=await call('geoda_table_read',{epoch:current,fields:['POLY_ID','ROW','COL'],limit:55});
  if(rows.rows.length!==50||rows.rows.some(({values:v},i)=>v[0]!==i+1||v[1]!==Math.floor(i/5)+1||v[2]!==1+i%5))throw Error('Cells');
  return {title,epoch:current,rows:rows.rows.length};
}
module.exports={emptyGrid};
