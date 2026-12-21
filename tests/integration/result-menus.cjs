// Drive the same window through MCP/WebMCP, context click and keyboard.
async function exercise(kind){
  const root=()=>document.querySelector('[data-study="'+kind+'"] .study-frame');
  const find=selector=>root()?.querySelector(selector);
  const visible=node=>!!node?.getClientRects().length;
  const wait=async(check,label)=>{
    for(let i=0;i<180;i++){
      if(check())return;
      await new Promise(r=>setTimeout(r,25));
    }
    throw Error(kind+' '+label+' '+document.body.innerText.slice(-250));
  };
  const bar=()=>find('[data-result-bar]');
  const menu=()=>find('.lisa-actions');
  const trigger=()=>find('[data-lisa-trigger]');
  if(kind==='moran'||kind==='spatialCorrelogram'){
    const run=()=>find(kind==='moran'?'#moran23-run':'button[type=submit]');
    await wait(()=>run()&&!run().disabled,'run');
    run().click();
  }
  await wait(()=>visible(trigger())&&!trigger().disabled,'result bar');
  if(bar().offsetHeight>52||visible(menu()))throw Error(kind+' not compact');
  if(kind==='mapView'&&visible(document.querySelector('[data-study="mapView"] aside')))throw Error('Map settings visible');
  if(['ward','dbscan30','heat30'].includes(kind)){
    await wait(()=>root().dataset.folded==='true'&&!visible(find('form')),'folded output');
    find('[data-parameters]').click();
    await wait(()=>visible(find('form')),'edit parameters');
    find('[data-parameters]').click();
    await wait(()=>!visible(find('form')),'return to result');
  }
  const r=root().getBoundingClientRect();
  root().dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,cancelable:true,clientX:r.right-10,clientY:r.bottom-8}));
  await wait(()=>visible(menu()),'right click');
  const b=menu().getBoundingClientRect();
  if(b.left<r.left-1||b.top<r.top-1||b.right>r.right+1||b.bottom>r.bottom+1)throw Error(kind+' menu bounds '+JSON.stringify({r,b}));
  const entries=menu().innerText;
  const page=find('button[data-submenu]');
  if(page){
    page.click();
    await wait(()=>visible(find('[data-back]')),'page');
    find('[data-back]').click();
    await wait(()=>visible(page),'back');
  }
  const escape=()=>window.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true}));
  escape();
  await wait(()=>!visible(menu()),'Escape');
  trigger().dispatchEvent(new KeyboardEvent('keydown',{key:'F10',shiftKey:true,bubbles:true,cancelable:true}));
  await wait(()=>visible(menu()),'Shift+F10');
  escape();
  await wait(()=>!visible(menu()),'dismiss');
  trigger().click();
  await wait(()=>visible(menu()),'Options');
  if(!entries||menu().innerText!==entries)throw Error(kind+' Options mismatch');
  const command={
    conditional:'[data-submenu="Horizontal Bins Breaks"]',
    '3d':'[data-submenu="View"]',
    averages:'[data-submenu="Axis Options"]',
    neighborMatch:'#neighbor28-settings'
  }[kind];
  if(command){
    const item=find(command);
    if(!visible(item))throw Error(kind+' missing '+command);
    item.click();
    if(kind==='neighborMatch'){
      await wait(()=>visible(find('#neighbor28-run')),'edit variables and weights');
    }else{
      await wait(()=>visible(find('[data-back]')),'open '+command);
      if(kind==='averages'){
        const toggle=find('.lisa-actions>div:not([hidden]) label:nth-child(2) input');
        toggle.click();
        await wait(()=>visible(find('.lisa-actions input[type=number]')),'custom axis range');
      }
    }
  }
  return entries.split('\n').filter(Boolean);
}
module.exports=async(h,invoke,additional=false)=>{
  if(additional){
    const report={};
    async function inspect(kind){
      if(h.attached)await h.attached(kind);
      report[kind]=await h.study(exercise,kind);
      await h.capture('menu-'+kind);
    }
    async function open(kind,fields,options={}){
      const {epoch}=await invoke('geoda_workspace_state',{});
      const {view}=await invoke('geoda_view_open',{epoch,kind,fields,...options});
      await inspect(kind);
      await invoke('geoda_view_close',{epoch,id:view.id});
    }
    await h.load('Oaxaca',570);
    const fields=['p_PHA10','p_PIND10','AFRO20'];
    await open('conditional',fields,{facet:'map',hm:'geoquantile',vm:'geoquantile'});
    await open('3d',fields);
    await h.open('averages','Explore');
    await inspect('averages');
    await h.close();
    await h.load('ChicagoSDOH',791);
    await open('neighborMatch',['ChldPvt14','EP_CROWD','EP_UNINSUR'],{neighborCount:6,epsg:3435});
    return report;
  }
  const report={};
  await h.load('Oaxaca',570);
  const {epoch}=await invoke('geoda_workspace_state',{});
  const fields=['p_PHA10','p_PIND10'];
  for(const kind of ['mapView','HISTOGRAM','box','SCATTER','matrix','pcp','bubble','ward','dbscan30','hdbscan30']){
    const {view}=await invoke('geoda_view_open',{epoch,kind,fields:fields.slice(0,['mapView','HISTOGRAM','box'].includes(kind)?1:2)});
    if(h.attached)await h.attached(kind);
    report[kind]=await h.study(exercise,kind);
    await h.capture('menu-'+kind);
    await invoke('geoda_view_close',{epoch,id:view.id});
  }
  for(const kind of ['moran','spatialCorrelogram','cartogram']){
    await h.open(kind,kind==='cartogram'?'Map':'Space');
    if(kind==='cartogram')await h.study(require('./cartogram-map.cjs').chooseCartogram,'housing');
    report[kind]=await h.study(exercise,kind);
    await h.capture('menu-'+kind);
    await h.close();
  }
  await h.load('ItalyBanks',261);
  const bank=(await invoke('geoda_workspace_state',{})).epoch;
  const {view}=await invoke('geoda_view_open',{epoch:bank,kind:'heat30',fields:['COORD_X','COORD_Y'],radius:73000});
  if(h.attached)await h.attached('heat30');
  report.heat30=await h.study(exercise,'heat30');
  await h.capture('menu-heat30');
  await invoke('geoda_view_close',{epoch:bank,id:view.id});
  return report;
};
