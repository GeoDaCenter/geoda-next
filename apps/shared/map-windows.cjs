// Only window placement and presentation settings travel in a project. Rendered data and callbacks
// never enter the project format. One slot is one subordinate result map.
const {displayHint}=require('./screen-rect.cjs');
const {scatterKinds,scatterStyle}=require('./moranViews.cjs');
const {outlineOptions}=require('./map-frame.cjs');
const {normalizeMapGraph}=require('./graph-display.cjs');
const {cartClasses}=require('./cartogram.cjs');
const {rateRows,saveRates}=require('./rates19.cjs');
const slots={
  validity22:['validationReport'],
  regression:['regressionReport'],
  averages:['averagesReport'],
  neighborMatch:['reference','attribute','spatial'],compare:['second'],movie:['second'],
  cartogram:['outline'],moranDiff:['period'],
  rate:['referenceRate'],risk:['referenceRate'],eb:['referenceRate'],spatialrate:['referenceRate'],spatialeb:['referenceRate']
};
const local=require('./lisa26.json');
function permitted(kind,role){
  if(role==='localParallel')return kind==='gearyMulti';
  return (local.includes(kind)&&kind!=='neighborMatch'?['paired','conditionalLisa','significance','box','continuous','localScatter']:slots[kind]||[]).includes(role);
}
function placements(kind,input){
  const out={};
  for(const [role,entry] of Object.entries(input||{})){
    if(!permitted(kind,role)||!entry)continue;
    const {x,y,width,height}=entry;
    if([x,y,width,height].every(n=>Number.isFinite(n)&&Math.abs(n)<=32768)&&width>=280&&height>=180)
      out[role]={x,y,width,height,...displayHint(entry),...(entry.closed===true?{closed:true}:{})};
    else if(entry.closed===true)out[role]={closed:true};
    if(out[role]&&role==='localScatter'&&Object.hasOwn(scatterKinds,kind)){
      const style=scatterStyle(entry.scatterStyle);
      if(style)out[role].scatterStyle=style;
    }
    if(out[role]&&role==='outline'&&entry.outline){
      const options=outlineOptions(entry.outline);
      if(options)out[role].outline=options;
    }
    const graph=role==='referenceRate'&&normalizeMapGraph(entry.mapGraph);
    if(out[role]&&graph)out[role].mapGraph=graph;
  }
  return out;
}
function position(area,rect,role){
  if(role==='conditionalLisa'){
    const width=Math.min(area.width,900),height=Math.min(area.height,580);
    return {source:rect,map:{x:Math.floor((area.width-width)/2),y:Math.floor((area.height-height)/2),width,height}};
  }
  const gap=8, width=Math.min(1680,area.width-2*gap);
  const three=role==='attribute'||role==='spatial';
  const cols=three&&width>=1440?3:2;
  const first=Math.min(width,Math.max(680,Math.round(width*(cols===3?.44:.55))));
  const rest=Math.max(370,Math.floor((width-first)/(cols-1))-gap);
  const x=Math.round((area.width-width)/2),y=Math.max(0,Math.min(rect.y,area.height-540));
  const height=Math.min(Math.max(540,Math.round(rect.height)),area.height-y);
  const offset=['attribute','localScatter','localParallel'].includes(role)?1:0;
  const shift=offset&&cols===2?32:0;
  return {source:{x,y,width:first,height},map:{
    x:Math.min(area.width-rest,x+first+gap+offset*(cols===3?rest+gap:0))-shift,
    y:y+shift,width:rest,height:height-shift}};
}
function validModel(kind,role,model,n){
  if(model?.moran){
    const {kind:method,fields,options}=model.moran;
    const {scatterKinds,moranOptions}=require('./moranViews.cjs');
    if(role!=='localScatter'||!Object.hasOwn(scatterKinds,kind)||method!==scatterKinds[kind]||
      !Array.isArray(fields)||!fields.every(f=>typeof f==='string')||
      !moranOptions(method,fields,options||{}))return false;
  }
  if(role==='localParallel'&&model&&(!Array.isArray(model.fields)||model.fields.length<2||model.fields.length>32||
    !model.fields.every(f=>typeof f==='string'&&Array.isArray(model.columns?.[f])&&model.columns[f].length===n)))return false;
  if(model&&role==='averagesReport'&&(!Array.isArray(model.report?.coefficients)||!Array.isArray(model.periods)||model.periods.length!==2))return false;
  if(model&&['regressionReport','validationReport'].includes(role)&&typeof model.text!=='string')return false;
  const renderer=['validationReport','regressionReport','averagesReport','localScatter','localParallel'].includes(role)?role:role==='referenceRate'?'rate':kind==='neighborMatch'?'neighbor':local.includes(kind)?'lisa':'stat';
  return permitted(kind,role)&&(!model||(model.renderer===renderer&&
    typeof model.title==='string'&&Array.isArray(model.keys)&&model.keys.length===n));
}
// Read from the acknowledged child. An old dialog must never save the
// replacement result or a different rate from its parent window.
function referenceEdit(peer,{version,category,field}){
  if(!peer?.ready||peer.role!=='referenceRate'||peer.output?.renderer!=='rate'||
    version!==(peer.version??0)||typeof category!=='boolean'||typeof field!=='string')
    throw Error('Map settings changed. Refresh geoda_workspace_state.');
  const {keys,result}=peer.output;
  const rows=rateRows(keys,result);
  return saveRates(field,keys,category?rows.categories:rows.values);
}
function analysisRows({output,outputs}){
  if(output?.renderer==='stat'&&output.style.cartogram&&output.keys.length<=1000)
    return {keys:output.keys,...cartClasses(output.style)};
  if(output?.renderer==='rate'&&output.keys.length<=1000)return rateRows(output.keys,output.result);
  return outputs;
}
// Keep field lists and geometries out of brush notifications to result windows.
function layerList(project){
  return project?.layers?.map(({name,visible,active,opacity,appearance,epsg,rows},index)=>({
    name,visible,active,opacity,appearance,epsg,rows,id:project.viewIds?.[index]??index
  }));
}
function overlayShapes({project,extent,layers}){
  const overlays={};
  layerList(project).forEach(({id,epsg,active},index)=>{
    if(!active&&epsg)overlays[id]=layers[index];
  });
  return {overlays,extent};
}
function referenceGraph(peer,version,mapGraph){
  if(!peer?.ready||peer.role!=='referenceRate'||peer.output?.renderer!=='rate'||(peer.version??0)!==version)
    throw Error('Choose a ready reference rate map.');
  peer.version=version+1;
  peer.ready=false;
  peer.summary=undefined;
  peer.mapGraph=mapGraph;
  peer.output={...peer.output,mapGraph};
}

function updateOutline(peer,version,outline){
  if(!peer?.ready||peer.role!=='outline'||!peer.output?.style?.cartogram||(peer.version??0)!==version)
    throw Error('Choose a ready cartogram companion map.');
  peer.version=version+1;
  peer.ready=false;
  peer.outline=outline;
  peer.output={...peer.output,outline};
}
module.exports={updateOutline,referenceGraph,referenceEdit,layerList,overlayShapes,analysisRows,permitted,placements,position,validModel};
