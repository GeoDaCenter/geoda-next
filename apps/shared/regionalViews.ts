import {finite,integerIn as int,isRecord,isStringList,oneOf} from './guards.ts';
type Options = Record<string,unknown>;
type TreeData = {keys: string[];columns: Record<string,number[]>;name?: string};
type Tree = {edges: number[][]};
const flags=['traceRepair','assess','compareScale','inspectAxes','cearaMercator','sourceClusters'] as const;
// Only validated, data-only settings are replayed from projects or commands.
const treeKinds=['schc','skater','redcap'];
function treeDefaults(kind: string,n: number,activeWeights?: unknown){
  return {weights:activeWeights?'active':'queen',linkage:kind==='skater'?'first':'ward',
    k:Math.min(kind==='schc'?2:5,n),transform:'zscore',distance:'euclidean'};
}
const regionKinds=['scmeans','makespatial',...treeKinds];
const text=(v: unknown): v is string=>typeof v==='string'&&v.length<=1024;
const spatialDefaults=(n: number,ceara=false,method='kmeans')=>({
  method,mode:'repair',k:ceara?12:Math.min(3,n),epsg:ceara?32724:3857,
  weights:'queen',weight:1,indicator:'',starts:150,iterations:1000,seed:method==='pam'?123456789:1,
  neighbors:8,transform:'zscore',init:'kmeans++',bound:0,boundField:''
});
// Seed a separate settings window. Do not run a second analysis until Run.
function centroidDraft(source: string,spec: Options,{theme,rows,activeWeights,activeEpsg}: {
  theme: {columns: string[]};rows: number;activeWeights?: unknown;activeEpsg?: number
}){
  const {fields,k,seed,transform,starts,iterations,neighbors,epsg}=spec;
  const method=spec.method??source;
  const switched=oneOf(source,['kmeans','ward'])&&oneOf(method,['kmeans','ward']);
  if(typeof method!=='string'||!oneOf(source,['pam','spectral','kmeans','kmedians','ward'])||(!switched&&source!==method)||!isStringList(fields)||fields.length>30||
      fields.some(f=>typeof f!=='string'||!theme.columns.includes(f)))
    throw Error('Choose up to 30 variables for centroid weighting.');
  const projection=epsg||activeEpsg;
  const options={...spatialDefaults(rows,false,method),mode:'manual',weight:1,
    epsg:oneOf(projection,[3857,32724,32616,3435])?projection:3857,weights:activeWeights?'active':'queen'};
  for(const [key,value] of Object.entries({k,seed,transform,...(method==='ward'?
    {linkage:spec.linkage,distance:spec.distance}:{starts,iterations,neighbors})}))
    if(value!=null)Object.assign(options,{[key]:value});
  // The list may still be empty while editing. Only valid, nonempty fits are recorded.
  const draft=regionOptions('scmeans',fields,options,true);
  if(!draft||draft.k>rows)throw Error('Review the cluster count and weighting parameters.');
  return {centroidSetup:{fields,options:draft}};
}
function regionOptions(kind: string,fields: string[],o: unknown,editing=false){
  if(!isRecord(o))return null;
  if(fields.length>30||new Set(fields).size!==fields.length||
    !oneOf(o.weights,['queen','rook','active'])||
    !oneOf(o.transform,['zscore','raw','mad','range','adjust','demean']))return null;
  const out: Partial<Record<typeof flags[number],boolean>> & {
    weights: string;transform: string;shape?: string;background?: string;autoWeightStop?: number;
  }={weights:o.weights,transform:o.transform};
  if(oneOf(o.shape,['rectangle','line','circle']))out.shape=o.shape;
  if(typeof o.background==='string'&&/^#[a-f0-9]{6}$/i.test(o.background))out.background=o.background;
  if(treeKinds.includes(kind)){
    const hierarchy=kind==='schc';
    const {k,linkage,distance,explain=false,regionPage=hierarchy?'tree':'map',treeOrientation='right',
      completeTree=false,showTree=!hierarchy,minSize=1,bound=0,boundField=''}=o;
    const full=['single','complete','average','ward'];
    const links=hierarchy?full:kind==='skater'?['first']:['first',...full];
    if(!fields.length||!int(k,2,hierarchy?20:64)||typeof linkage!=='string'||!links.includes(linkage)||
      !oneOf(distance,['euclidean','manhattan'])||linkage==='ward'&&distance!=='euclidean'||
      typeof completeTree!=='boolean'||typeof showTree!=='boolean'||typeof explain!=='boolean'||
      !oneOf(treeOrientation,['right','top'])||!oneOf(regionPage,['tree','summary','map','steps'])||
      regionPage==='steps'&&!explain||!hierarchy&&regionPage==='tree'||
      !int(minSize,1,4096)||!finite(bound)||bound<0||!text(boundField)||bound&&!boundField||
      hierarchy&&(boundField||minSize!==1)||boundField&&minSize!==1)return null;
    return {...out,k,linkage,distance,method:kind,explain,regionPage,treeOrientation,completeTree,showTree,minSize,bound,boundField};
  }
  const {mode,k,method,epsg,weight,indicator,starts,iterations,seed,neighbors,init,bound,boundField}=o;
  if(kind==='makespatial'&&(!indicator||mode!=='repair'||method!=='kmeans'))return null;
  if(!oneOf(mode,['attributes','repair','manual','auto','only','include'])||
     !oneOf(method,['kmeans','kmedians','pam','spectral','ward'])||
     (!editing&&(mode==='only')!==!fields.length)||!int(k,2,20)||!oneOf(epsg,[3857,32724,32616,3435])||
     !finite(weight)||weight<0||weight>1||!text(indicator)||indicator&&mode!=='repair'||
     !int(starts,1,1000)||!int(iterations,1,10000)||!int(seed,1,2147480000)||!int(neighbors,1,5000)||
     !oneOf(init,['random','kmeans++'])||!finite(bound)||bound<0||!text(boundField)||bound&&!boundField||
     (boundField||init==='random')&&(mode!=='repair'||method!=='kmeans'||indicator))return null;
  if(o.autoWeightStop!==undefined){
    if(mode!=='auto'||!finite(o.autoWeightStop)||o.autoWeightStop<=0||o.autoWeightStop>=1)return null;
    out.autoWeightStop=o.autoWeightStop;
  }
  if(method==='ward'){
    const {linkage='ward',distance='euclidean'}=o;
    if(!oneOf(linkage,['ward','single','complete','average'])||
      !oneOf(distance,['euclidean','manhattan'])||linkage==='ward'&&distance!=='euclidean')return null;
    Object.assign(out,{linkage,distance});
  }else if(o.linkage!==undefined||o.distance!==undefined)return null;
  for(const key of flags)
    if(typeof o[key]==='boolean')out[key]=o[key];
  if((out.sourceClusters||out.traceRepair)&&mode!=='repair')return null;
  return {...out,mode,k,method,epsg,weight,indicator,starts,iterations,seed,neighbors,init,bound,boundField};
}
function regionSpec({kind,fields,options}: {kind: string;fields: string[];options: Options}){
  const {shape,background,sourceClusters,regionPage,treeOrientation,completeTree,showTree,...opts}=options;
  if(treeKinds.includes(kind))
    return {model:'cluster_tool',method:'regional21',x:fields,options:opts};
  return {model:'cluster_tool',method:'spatial21',x:fields,options:opts};
}
function regionAuto({kind,options:o}: {kind: string;options: Options},n: number){
  if(!regionKinds.includes(kind))return true;
  if(treeKinds.includes(kind))return n>=2&&n<=1000&&finite(o.k)&&o.k<=n&&(o.minSize==null||finite(o.minSize)&&o.minSize<=n)&&(!o.explain||n<=32);
  return n>=2&&n<=1000&&finite(o.starts)&&o.starts<=200&&finite(o.iterations)&&o.iterations<=1000&&(!o.traceRepair||n<=512)&&
    (!o.assess||n<=512)&&(!o.inspectAxes||n<=512);
}
function treePayload({keys,columns,name}: TreeData,r: Tree){
  const field=Object.keys(columns).find(c=>columns[c]!.every((v,i)=>String(v)===String(keys[i])))||'OBS_ID';
  return {edges:r.edges,name:name||'GeoDa',field};
}
function writeTree(keys: string[],labels: number[],{field,name,edges}: ReturnType<typeof treePayload>,complete: boolean){
  if(keys.some(k=>/[\s"]/.test(k))||/[\s"]/.test(field))throw Error('GWT requires IDs without whitespace or quotation marks.');
  const lines=['0 '+keys.length+' "'+name.replace(/["\n\r]/g,' ')+'" '+field];
  for(const [i,j,cost] of edges){
    if(i===undefined||j===undefined||cost===undefined||keys[i]===undefined||keys[j]===undefined)throw Error('Invalid tree edge.');
    if(!complete&&labels[i]!==labels[j])continue;
    lines.push(keys[i]+' '+keys[j]+' '+cost,keys[j]+' '+keys[i]+' '+cost);
  }
  return lines.join('\n')+'\n';
}
const treeWeights=(data: TreeData,r: Tree & {values: number[]},complete: boolean)=>writeTree(data.keys,r.values,treePayload(data,r),complete);
export {treeDefaults,centroidDraft,treeKinds,treePayload,treeWeights,writeTree,regionKinds,regionOptions,regionSpec,spatialDefaults,regionAuto};
