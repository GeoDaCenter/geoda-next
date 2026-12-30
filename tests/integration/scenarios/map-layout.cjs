async function mapLayout({call,toolbar,drive,menu,capture}){
  const epoch=await require('./classic-menus.cjs').sample(toolbar,call,'Ceara');
  if(menu)await toolbar(()=>localStorage.setItem('geoda-next.language','zh'));
  const {rows}=await call('geoda_table_read',{epoch,fields:['housing'],limit:6});
  const state=()=>call('geoda_workspace_state',{epoch});
  await call('geoda_selection',{epoch,revision:(await state()).revision,keys:rows.map(r=>r.key),mode:'replace'});
  const {view}=await call('geoda_view_open',{epoch,kind:'mapView',fields:['housing'],style:'geojenks',k:5,basemap:'earth',transparency:27});
  const image=args=>call('geoda_plot_image',{epoch,id:view.id,format:'svg',...args});
  for(const args of [{part:'legend'},{width:500,height:450},{width:9900}]){
    if(await image(args).then(()=>true,()=>false))throw Error('Invalid vector settings');
  }
  const vector=await image({width:796,dpi:150,layout:{show:false}});
  const xml=atob(vector.base64);
  const marks=(xml.match(/data-slot="/g)||[]).length;
  if(vector.mimeType!=='image/svg+xml'||vector.width!==796||vector.height!==553||!xml.includes('data-dpi="150"')||
    !xml.includes('data-local-base=')||!xml.includes('fill-opacity="0.73"')||xml.includes('data-brush=')||
    marks!==184||(xml.match(/data-selected="true"/g)||[]).length!==6||xml.includes('font-weight="bold"'))throw Error(xml.slice(0,550)+' '+marks);
  const labelXml=atob((await image({})).base64);
  if(!labelXml.includes('paint-order="stroke" font-weight="bold"'))throw Error('Missing text halo over basemap');
  const png=await image({format:'png'}),bmp=await image({format:'bmp',width:398});
  if(png.width!==1592||png.height!==1106||atob(bmp.base64).slice(0,2)!=='BM'||bmp.height!==276)throw Error('Raster dimensions');
  const label=await drive('study',async()=>{
    const q=s=>document.querySelector('[data-study=mapView] '+s);
    const wait=async f=>{for(let i=0;i<300;i++){if(f())return;await new Promise(r=>setTimeout(r,20))}throw Error(String(f))};
    q('[data-panel]').dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,cancelable:true,clientX:150,clientY:120}));
    await wait(()=>q('[data-map-image]'));
    if(!q('[data-map-copy]'))throw Error('Map copy');
    q('[data-map-image]').click();
    await wait(()=>q('.layout-frame img')?.naturalWidth);
    if(!q('[data-layout-legend]')||q('[data-layout-format]').options.length!==3)throw Error('Map format');
    return q('.lisa-layout').getAttribute('aria-label');
  },'mapLayout499');
  if(label!==(menu?'地图布局预览':'Map Layout Preview'))throw Error(label);
  if(capture)await capture('map-layout','.lisa-layout');
  await drive('study',async()=>{
    const q=s=>document.querySelector('[data-study=mapView] '+s);
    q('[data-layout-close]').click();
    await new Promise(r=>requestAnimationFrame(r));
    if(q('.lisa-layout')||!q('[data-local-base]'))throw Error('Map changed on cancel');
  },'mapLayout499:close');
  const {view:cart}=await call('geoda_view_open',{epoch,kind:'cartogram',fields:['housing','sanitation']});
  const circles=atob((await image({id:cart.id})).base64);
  if((circles.match(/<circle /g)||[]).length!==184||!circles.includes('font-weight="bold"')||!circles.includes('sanitation'))throw Error('Cartogram vector');
  if((await state()).selectedCount!==6)throw Error('Selection changed');
  return {label,marks,selected:6,cartogram:184};
}
module.exports={mapLayout};
