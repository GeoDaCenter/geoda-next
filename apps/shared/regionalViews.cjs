// Only validated, data-only settings are replayed from projects or commands.
const regionKinds=['scmeans'];
const int=(v,a,b)=>Number.isInteger(v)&&v>=a&&v<=b;
const text=v=>typeof v==='string'&&v.length<=1024;
const spatialDefaults=(n,ceara=false,method='kmeans')=>({
  method,mode:'repair',k:ceara?12:Math.min(3,n),epsg:ceara?32724:3857,
  weights:'queen',weight:1,indicator:'',starts:150,iterations:1000,seed:method==='pam'?123456789:1,
  neighbors:8,transform:'zscore',init:'kmeans++',bound:0,boundField:''
});
function regionOptions(kind,fields,o){
  if(fields.length>30||new Set(fields).size!==fields.length||
    !['queen','rook','active'].includes(o.weights)||
    !['zscore','raw','mad','range','adjust','demean'].includes(o.transform))return null;
  const out={weights:o.weights,transform:o.transform};
  if(['rectangle','line','circle'].includes(o.shape))out.shape=o.shape;
  if(typeof o.background==='string'&&/^#[a-f0-9]{6}$/i.test(o.background))out.background=o.background;
  const {mode,k,method,epsg,weight,indicator,starts,iterations,seed,neighbors,init,bound,boundField}=o;
  if(!['attributes','repair','manual','auto','only','include'].includes(mode)||
     !['kmeans','kmedians','pam','spectral','ward'].includes(method)||
     (mode==='only')!==!fields.length||!int(k,2,20)||![3857,32724,32616,3435].includes(epsg)||
     !Number.isFinite(weight)||weight<0||weight>1||!text(indicator)||indicator&&mode!=='repair'||
     !int(starts,1,1000)||!int(iterations,1,10000)||!int(seed,1,2147480000)||!int(neighbors,1,5000)||
     !['random','kmeans++'].includes(init)||!Number.isFinite(bound)||bound<0||!text(boundField)||bound&&!boundField||
     (boundField||init==='random')&&(mode!=='repair'||method!=='kmeans'||indicator))return null;
  for(const key of ['traceRepair','assess','compareScale','inspectAxes','cearaMercator','sourceClusters'])
    if(typeof o[key]==='boolean')out[key]=o[key];
  if((out.sourceClusters||out.traceRepair)&&mode!=='repair')return null;
  return {...out,mode,k,method,epsg,weight,indicator,starts,iterations,seed,neighbors,init,bound,boundField};
}
function regionSpec({kind,fields,options}){
  const {shape,background,sourceClusters,...opts}=options;
  return {model:'cluster_tool',method:'spatial21',x:fields,options:opts};
}
function regionAuto({kind,options:o},n){
  if(!regionKinds.includes(kind))return true;
  return n>=2&&n<=1000&&o.starts<=200&&o.iterations<=1000&&(!o.traceRepair||n<=512)&&
    (!o.assess||n<=512)&&(!o.inspectAxes||n<=512);
}
module.exports={regionKinds,regionOptions,regionSpec,spatialDefaults,regionAuto};
