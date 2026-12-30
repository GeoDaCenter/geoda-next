async function matchTree({call,toolbar,menu,drive,capture,exportPair,reopen}){
  const epoch=await require('./classic-menus.cjs').sample(toolbar,call,'ChicagoCCA'),idField='area_num_1';
  if(menu)await toolbar(()=>{localStorage.setItem('geoda-next.language','zh');window.dispatchEvent(new Event('geoda-next.language'))});
  const state=()=>call('geoda_workspace_state',{});
  const wait=async(f,label)=>{
    for(let i=0;i<500;i++){if(await f())return;await new Promise(r=>setTimeout(r,25))}
    throw Error(label||String(f));
  };
  await call('geoda_view_open',{epoch,kind:'neighborMatch',fields:['TOT_POP','MEDINC'],epsg:4326,spanningTree:true});
  const tree=(offset=0)=>call('geoda_geometry',{epoch,method:'tree',offset,limit:40,idField});
  const a=await tree(),b=await tree(40);
  if(a.total!==76||b.rows.length!==36||!a.identifiers.includes(idField))throw Error('Tree paging');
  const actual=await drive('study',async()=>{
    const root=document.querySelector('[data-study=neighborMatch]'),q=s=>root.querySelector(s);
    const wait=async f=>{
      for(let i=0;i<300;i++){if(f())return;await new Promise(r=>setTimeout(r,20))}
      throw Error(String(f)+' '+q('[role=alert]')?.textContent);
    };
    await wait(()=>q('[data-tree-edges="76"]'));
    q('.nm-side svg').dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,cancelable:true}));
    await wait(()=>q('[data-submenu="Minimum Spanning Tree"]')?.offsetWidth);
    q('[data-submenu="Minimum Spanning Tree"]').click();
    await wait(()=>q('[data-shape-action=treeSave]')?.offsetWidth);
    q('[data-shape-action=treeSave]').click();
    await wait(()=>q('dialog [data-add-id]:enabled'));
    if(!q('dialog button[type=submit]:disabled'))throw Error('Requires ID');
    q('[data-add-id]').click();
    await wait(()=>q('dialog input')?.value==='POLY_ID');
    q('dialog .xp-row button').click();await wait(()=>q('dialog [data-add-id]'));
    const select=q('dialog select');
    select.value='area_num_1';select.dispatchEvent(new Event('change',{bubbles:true}));
    await wait(()=>q('dialog button[type=submit]:enabled'));
    const saved=HTMLAnchorElement.prototype.click,create=URL.createObjectURL,blobs=new Map();
    let result;
    try{
      URL.createObjectURL=blob=>{const url=create.call(URL,blob);blobs.set(url,blob);return url};
      HTMLAnchorElement.prototype.click=function(){
        if(this.download!=='ChicagoCCA MST.gwt')throw Error(this.download);
        result=blobs.get(this.href).text();
      };
      q('dialog button[type=submit]').click();
      await wait(()=>!q('dialog[open]'));
      return await result;
    }finally{URL.createObjectURL=create;HTMLAnchorElement.prototype.click=saved}
  },'matchTree322');
  const lines=actual.trim().split('\n');
  if(actual!==a.gwt+b.gwt||lines.length!==153)throw Error('GWT: '+lines[0]+' vs '+a.gwt.split('\n')[0]);
  for(let i=1;i<lines.length;i+=2){
    const [x,y,d]=lines[i].split(' ');
    if(lines[i+1]!==[y,x,d].join(' ')||!(+d>0))throw Error('Reverse edge '+i);
  }
  const coords=await call('geoda_geometry',{epoch,method:'centroid',limit:100});
  await call('geoda_geometry',{epoch,method:'centroid',filename:'Centers322',saveAs:'shp',createProject:true});
  await drive('table',async()=>{
    for(let i=0;i<300;i++){
      if(document.querySelector('#export-project:checked'))return;
      await new Promise(r=>setTimeout(r,20));
    }
    throw Error('Missing export dialog');
  },'ready');
  await exportPair(wait,'Centers322.zip','PK');
  await drive('table',()=>document.querySelector('#export-cancel').click(),'close');
  await toolbar(()=>{document.querySelector('[data-tool=CLOSE]').click();document.querySelector('.close-workspace [value=close]').click()});
  await wait(()=>toolbar(()=>!!document.querySelector('[data-tool=OPEN]:enabled')));
  await reopen();
  await wait(()=>toolbar(()=>!!document.querySelector('[data-tool=TABLE]:enabled')));
  const next=(await state()).epoch;
  const info=await call('geoda_project_info',{epoch:next});
  const reopened=await call('geoda_geometry',{epoch:next,method:'centroid',limit:100});
  if(info.layer!=='Centers322'||info.layerCount!==1||info.records!==77||reopened.rows.some(({key,x,y},i)=>
    coords.rows[i].key!==key||Math.hypot(x-coords.rows[i].x,y-coords.rows[i].y)>1e-9))throw Error('Derived project '+JSON.stringify(info));
  return {header:lines[0],links:lines.length-1,layer:info.layer,rows:reopened.rows.length};
}
module.exports={matchTree};
