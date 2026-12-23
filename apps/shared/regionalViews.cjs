// Only validated, data-only settings are replayed from projects or commands.
const treeKinds=['schc','skater','redcap'];
function treeDefaults(kind,n,activeWeights){
  return {weights:activeWeights?'active':'queen',linkage:kind==='skater'?'first':'ward',
    k:Math.min(kind==='schc'?2:5,n),transform:'zscore',distance:'euclidean'};
}
const regionKinds=['scmeans','makespatial',...treeKinds];
const int=(v,a,b)=>Number.isInteger(v)&&v>=a&&v<=b;
const text=v=>typeof v==='string'&&v.length<=1024;
const spatialDefaults=(n,ceara=false,method='kmeans')=>({
  method,mode:'repair',k:ceara?12:Math.min(3,n),epsg:ceara?32724:3857,
  weights:'queen',weight:1,indicator:'',starts:150,iterations:1000,seed:method==='pam'?123456789:1,
  neighbors:8,transform:'zscore',init:'kmeans++',bound:0,boundField:''
});
// Seed a separate settings window. Do not run a second analysis until Run.
function centroidDraft(source,spec,{theme,rows,activeWeights,activeEpsg}){
  const {fields,k,seed,transform,starts,iterations,neighbors,epsg}=spec;
  const method=spec.method??source;
  const switched=['kmeans','ward'].includes(source)&&['kmeans','ward'].includes(method);
  if(!['pam','spectral','kmeans','kmedians','ward'].includes(source)||(!switched&&source!==method)||!Array.isArray(fields)||fields.length>30||
      fields.some(f=>typeof f!=='string'||!theme.columns.includes(f)))
    throw Error('Choose up to 30 variables for centroid weighting.');
  const projection=epsg||activeEpsg;
  const options={...spatialDefaults(rows,false,method),mode:'manual',weight:1,
    epsg:[3857,32724,32616,3435].includes(projection)?projection:3857,weights:activeWeights?'active':'queen'};
  for(const [key,value] of Object.entries({k,seed,transform,...(method==='ward'?
    {linkage:spec.linkage,distance:spec.distance}:{starts,iterations,neighbors})}))
    if(value!=null)options[key]=value;
  // The list may still be empty while editing. Only valid, nonempty fits are recorded.
  const draft=regionOptions('scmeans',fields,options,true);
  if(!draft||draft.k>rows)throw Error('Review the cluster count and weighting parameters.');
  return {centroidSetup:{fields,options:draft}};
}
function regionOptions(kind,fields,o,editing=false){
  if(fields.length>30||new Set(fields).size!==fields.length||
    !['queen','rook','active'].includes(o.weights)||
    !['zscore','raw','mad','range','adjust','demean'].includes(o.transform))return null;
  const out={weights:o.weights,transform:o.transform};
  if(['rectangle','line','circle'].includes(o.shape))out.shape=o.shape;
  if(typeof o.background==='string'&&/^#[a-f0-9]{6}$/i.test(o.background))out.background=o.background;
  if(treeKinds.includes(kind)){
    const hierarchy=kind==='schc';
    const {k,linkage,distance,explain=false,regionPage=hierarchy?'tree':'map',treeOrientation='right',
      completeTree=false,showTree=!hierarchy,minSize=1,bound=0,boundField=''}=o;
    const full=['single','complete','average','ward'];
    const links=hierarchy?full:kind==='skater'?['first']:['first',...full];
    if(!fields.length||!int(k,2,hierarchy?20:64)||!links.includes(linkage)||
      !['euclidean','manhattan'].includes(distance)||linkage==='ward'&&distance!=='euclidean'||
      ![completeTree,showTree,explain].every(v=>typeof v==='boolean')||
      !['right','top'].includes(treeOrientation)||!['tree','summary','map','steps'].includes(regionPage)||
      regionPage==='steps'&&!explain||!hierarchy&&regionPage==='tree'||
      !int(minSize,1,4096)||!Number.isFinite(bound)||bound<0||!text(boundField)||bound&&!boundField||
      hierarchy&&(boundField||minSize!==1)||boundField&&minSize!==1)return null;
    return {...out,k,linkage,distance,method:kind,explain,regionPage,treeOrientation,completeTree,showTree,minSize,bound,boundField};
  }
  const {mode,k,method,epsg,weight,indicator,starts,iterations,seed,neighbors,init,bound,boundField}=o;
  if(kind==='makespatial'&&(!indicator||mode!=='repair'||method!=='kmeans'))return null;
  if(!['attributes','repair','manual','auto','only','include'].includes(mode)||
     !['kmeans','kmedians','pam','spectral','ward'].includes(method)||
     (!editing&&(mode==='only')!==!fields.length)||!int(k,2,20)||![3857,32724,32616,3435].includes(epsg)||
     !Number.isFinite(weight)||weight<0||weight>1||!text(indicator)||indicator&&mode!=='repair'||
     !int(starts,1,1000)||!int(iterations,1,10000)||!int(seed,1,2147480000)||!int(neighbors,1,5000)||
     !['random','kmeans++'].includes(init)||!Number.isFinite(bound)||bound<0||!text(boundField)||bound&&!boundField||
     (boundField||init==='random')&&(mode!=='repair'||method!=='kmeans'||indicator))return null;
  if(o.autoWeightStop!==undefined){
    if(mode!=='auto'||!Number.isFinite(o.autoWeightStop)||o.autoWeightStop<=0||o.autoWeightStop>=1)return null;
    out.autoWeightStop=o.autoWeightStop;
  }
  if(method==='ward'){
    const {linkage='ward',distance='euclidean'}=o;
    if(!['ward','single','complete','average'].includes(linkage)||
      !['euclidean','manhattan'].includes(distance)||linkage==='ward'&&distance!=='euclidean')return null;
    Object.assign(out,{linkage,distance});
  }else if(o.linkage!==undefined||o.distance!==undefined)return null;
  for(const key of ['traceRepair','assess','compareScale','inspectAxes','cearaMercator','sourceClusters'])
    if(typeof o[key]==='boolean')out[key]=o[key];
  if((out.sourceClusters||out.traceRepair)&&mode!=='repair')return null;
  return {...out,mode,k,method,epsg,weight,indicator,starts,iterations,seed,neighbors,init,bound,boundField};
}
function regionSpec({kind,fields,options}){
  const {shape,background,sourceClusters,regionPage,treeOrientation,completeTree,showTree,...opts}=options;
  if(treeKinds.includes(kind))
    return {model:'cluster_tool',method:'regional21',x:fields,options:opts};
  return {model:'cluster_tool',method:'spatial21',x:fields,options:opts};
}
function regionAuto({kind,options:o},n){
  if(!regionKinds.includes(kind))return true;
  if(treeKinds.includes(kind))return n>=2&&n<=1000&&o.k<=n&&(o.minSize??1)<=n&&(!o.explain||n<=32);
  return n>=2&&n<=1000&&o.starts<=200&&o.iterations<=1000&&(!o.traceRepair||n<=512)&&
    (!o.assess||n<=512)&&(!o.inspectAxes||n<=512);
}
function treePayload({keys,columns,name},r){
  const field=Object.keys(columns).find(c=>columns[c].every((v,i)=>String(v)===String(keys[i])))||'OBS_ID';
  return {edges:r.edges,name:name||'GeoDa',field};
}
function writeTree(keys,labels,{field,name,edges},complete){
  if(keys.some(k=>/[\s"]/.test(k))||/[\s"]/.test(field))throw Error('GWT requires IDs without whitespace or quotation marks.');
  const lines=['0 '+keys.length+' "'+name.replace(/["\n\r]/g,' ')+'" '+field];
  for(const [i,j,cost] of edges){
    if(!complete&&labels[i]!==labels[j])continue;
    lines.push(keys[i]+' '+keys[j]+' '+cost,keys[j]+' '+keys[i]+' '+cost);
  }
  return lines.join('\n')+'\n';
}
const treeWeights=(data,r,complete)=>writeTree(data.keys,r.values,treePayload(data,r),complete);
module.exports={treeDefaults,centroidDraft,treeKinds,treePayload,treeWeights,writeTree,regionKinds,regionOptions,regionSpec,spatialDefaults,regionAuto};
