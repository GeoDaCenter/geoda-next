// Project recipes contain only inputs. Recompute the fit from the current
// layer, then apply any user-defined legend ordering to the fresh result.
// Classic GeoDa Unique Values (GdaConst::unique_colors_60).
const clusterColors=[
  '#a6cee3','#1f78b4','#b2df8a','#33a02c','#fb9a99','#e31a1c','#fdbf6f','#ff7f00','#6a3d9a','#ffff99',
  '#b15928','#ffffb3','#bebada','#fb8072','#80b1d3','#b3de69','#fccde5','#d9d9d9','#bc80bd','#ccebc5',
  '#8c4646','#e57e39','#f2a200','#a6a053','#004d29','#003033','#003d73','#c6b6f2','#571a66','#ffbfd9',
  '#e58273','#8c6246','#4c3300','#34731d','#608071','#40d9ff','#99adcc','#1f004d','#a6006f','#ff4073',
  '#a62c00','#d9b8a3','#595543','#aad9a3','#00bf80','#396773','#003ad9','#625673','#f279ba','#f20020',
  '#4c1400','#33271a','#e5da39','#3df23d','#66ccc5','#00a2f2','#5965b3','#b836d9','#590024','#000024',
];
const clusterSwatch=i=>clusterColors[i%clusterColors.length];
// Density maps reserve label zero for noise.
const densityMaps=['dbscan30','hdbscan30'];
// Match maps keep every target ID, including categories absent from the saved column.
function validMatchIds(ids){
  return Array.isArray(ids)&&ids.length>=2&&ids.length<=64&&ids.every(Number.isSafeInteger)&&new Set(ids).size===ids.length;
}
function matchLegend(data,ids){
  const slots=new Map(ids.map((id,i)=>[id,i]));
  const legend=ids.map((id,i)=>({label:String(id),color:clusterSwatch(i),count:0}));
  legend.push({label:'Unmatched',color:'#ffffff',count:0});
  const classes=data.values.map(v=>{
    const slot=v==null?ids.length:slots.get(v);
    if(slot===undefined)throw Error('The saved match field contains an unknown target ID.');
    legend[slot].count++;
    return slot;
  });
  if(!legend.at(-1).count)legend.pop();
  return {...data,classes,legend,breaks:ids.slice(0,-1)};
}
const clusterMapNames={validity22:'Validation Cluster Map',match22:'Cluster Match Map',kmeans:'KMeans Cluster Map',kmedians:'KMedians Cluster Map',
  pam:'KMedoids Cluster Map',spectral:'Spectral Clustering Map',ward:'Hierarchical Cluster Map',
  makespatial:'Make Spatial Cluster Map',scmeans:'SC KMeans Cluster Map',schc:'Hierarchical Cluster Map',
  azp:'AZP Cluster Map',maxp:'Max-p Cluster Map',
  skater:'Skater Cluster Map',redcap:'REDCAP Cluster Map',
  dbscan30:'DBScan Cluster Map',hdbscan30:'HDBScan Cluster Map'};
const clusterMapKinds=Object.keys(clusterMapNames);
const partitions=['kmeans','kmedians'];
const {regionKinds}=require('./regionalViews.cjs');
const clusterKinds=['validity22','match22','maxp','azp',...regionKinds,...partitions,'pam','spectral','ward','dbscan30','hdbscan30'];
const integer=(v,min,max)=>Number.isSafeInteger(v)&&v>=min&&v<=max;
// Share fractional limits across settings, MCP and WebMCP.
const populationFloor=(values,pct=10)=>values.reduce((s,v)=>s+v,0)*pct/100;
function partitionDefaults(chapter=false,median=false){
  return {components:chapter?4:0,transform:'zscore',init:median?'random':'kmeans++',
    distance:median?'manhattan':'euclidean',starts:150,iterations:1000,bound:0,boundField:'',elbow:false};
}
function partitionOptions(kind,fields,o){
  if(!fields.length||fields.length>128||new Set(fields).size!==fields.length||!integer(o.k,2,20))return null;
  const {k,seed}=o;
  const style={};
  if(o.shape!==undefined){
    if(!['rectangle','circle','line'].includes(o.shape))return null;
    style.shape=o.shape;
  }
  if(o.background!==undefined){
    if(typeof o.background!=='string'||!/^#[a-f0-9]{6}$/i.test(o.background))return null;
    style.background=o.background;
  }
  if(o.fast===true)return kind==='kmeans'&&integer(seed,0,2147483647)?{k,seed,fast:true,...style}:null;
  const {components,transform,init,distance,starts,iterations,bound,boundField,elbow}=o;
  if(!integer(seed,1,2147480000)||!integer(starts,1,1000)||!integer(iterations,1,10000)||
    !integer(components,0,fields.length)||!['zscore','raw','range','adjust','mad','demean'].includes(transform)||
    !['random','kmeans++'].includes(init)||!['euclidean','manhattan'].includes(distance)||
    typeof elbow!=='boolean'||typeof boundField!=='string'||boundField.length>1024||
    !Number.isFinite(bound)||(boundField?bound<=0||elbow:bound!==0)||
    (kind==='kmedians'&&(init!=='random'||distance!=='manhattan'||elbow||o.explain)))return null;
  const saved={...style,k,seed,components,transform,init,distance,starts,iterations,bound,boundField,elbow};
  if(o.randomArithmetic!=null){
    if(!['split','fused'].includes(o.randomArithmetic))return null;
    saved.randomArithmetic=o.randomArithmetic;
  }
  for(const key of ['explain','inspectStarts']){
    if(o[key]!==undefined&&typeof o[key]!=='boolean')return null;
    if(o[key])saved[key]=true;
  }
  if(o.explain&&(starts!==1||iterations>100||elbow||bound||o.inspectStarts))return null;
  if(o.seedRows!=null){
    const rows=o.seedRows;
    if(!Array.isArray(rows)||rows.length&&(!o.explain||rows.length!==k||
      new Set(rows).size!==k||!rows.every(v=>integer(v,0,31))))return null;
    if(rows.length)saved.seedRows=rows;
  }
  if(o.clusterOrder!==undefined){
    const order=o.clusterOrder;
    if(!Array.isArray(order)||order.length!==k||new Set(order).size!==k||!order.every(v=>integer(v,0,k-1)))return null;
    saved.clusterOrder=order;
  }
  return saved;
}
function partitionSpec({kind:model,fields:x,options}){
  const {k,seed,fast,clusterOrder,shape,background,...settings}=options;
  return {model,x,k,seed,...(fast?{}:{options:settings})};
}
function automaticPartition({kind,fields,options:o},rows){
  if(!partitions.includes(kind))return true;
  if(o.k>rows||o.components>=rows||o.seedRows?.some(i=>i>=rows))return false;
  if(o.fast)return true;
  // Long searches require an explicit Run, even when opening a local file.
  return o.starts<=200&&o.iterations<=1000&&(!o.elbow||rows*fields.length*o.starts<=250000);
}
function partitionSummary(keys,r){
  const stats=clusterSummary(keys,r.labels,r.sizes);
  if(r.merges?.length)return {...stats,k:r.k,total:r.total,within:r.within,between:r.between,ratio:r.ratio,
    centers:r.centers,groups:r.groups,merges:r.n<=1000?r.merges:undefined,
    cuts:r.cuts?.map(({k,ratio,sizes})=>({k,ratio,sizes}))};
  const {total,within,between,ratio,centers,groups,distances,boundSums,accepted,bestSeed,converged,iterations}=r;
  return {...stats,k:r.k,total,within,between,ratio,centers,groups,distances,boundSums,accepted,bestSeed,converged,iterations};
}
/** @param {object|null} [hierarchy] */
function clusterSummary(keys,labels,counts,noise=0,hierarchy=null){
  if(keys.length>1000)return {counts,noise};
  const members={keys,labels};
  if(hierarchy)Object.assign(members,{core:hierarchy.core,membership:hierarchy.hierarchy.membership,
    outlier:hierarchy.hierarchy.outlier});
  return {counts,noise,members};
}
function clusterPage(members,{category,offset=0,limit=100,finalist}){
  if(!members)throw Error('Read a fitted cluster window with at most 1000 rows.');
  const {keys,labels}=members;
  const candidate=members.finalists?.[finalist-1];
  if(finalist!==undefined&&!candidate)throw Error('Choose an available Max-p finalist with inspectGrowth enabled.');
  // Growth IDs remain stable through local search. Map classes are
  // renumbered separately by size, including for the winner.
  const {initial,final,...costs}=candidate??{};
  const matches=[];
  for(let i=0;i<keys.length;i++){
    if(category===undefined||category===labels[i])matches.push({key:keys[i],cluster:labels[i],
      ...(candidate?{beforeSearch:initial[i],afterSearch:final[i],reassigned:initial[i]!==final[i]}:{}),
      ...(members.targetIds?{targetId:members.targetIds[i]}:{}),
      ...(members.roles?{role:members.roles[i],coreDistance:members.core[i]}:
        members.core?{coreDistance:members.core[i],membership:members.membership[i],outlier:members.outlier[i]}:{})});
  }
  return {total:keys.length,matches:matches.length,offset,...(candidate?{finalist,...costs}:{}),rows:matches.slice(offset,offset+limit)};
}
module.exports={populationFloor,validMatchIds,matchLegend,densityMaps,clusterMapNames,clusterMapKinds,clusterColors,clusterSwatch,partitions,clusterKinds,partitionDefaults,partitionOptions,partitionSpec,automaticPartition,clusterSummary,partitionSummary,clusterPage};
