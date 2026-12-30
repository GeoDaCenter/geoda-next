import {isList,isRecord,finite} from './guards.ts';
type Graph=ReturnType<typeof spiralAffinity>;
// The two classic fits and their seeds are independent of the Spectral solver.
export function classicSpecs(x:string[],transform:string){
  return {
    kmeans:{model:'kmeans',x,k:2,seed:1,options:{components:0,transform,
      init:'kmeans++',distance:'euclidean',starts:150,iterations:1000,bound:0,boundField:'',elbow:false}},
    pam:{model:'cluster_tool',method:'pam',x,options:{k:2,transform,distance:'manhattan',
      iterations:100,fastSwap:'on',initialization:'lab',seed:123456789}}
  };
}

// Build the same Euclidean graph once for all three partitions. An undirected
// edge counts once toward the cut and contributes to both endpoint degrees.
export function spiralAffinity(raw:number[][],{transform,affinity,neighbors}:{transform:string;affinity:string;neighbors:number|string}){
  const n=raw.length,k=Number(neighbors);
  if(!['zscore','raw'].includes(transform)||!['mutual','knn'].includes(affinity)||
    !Number.isInteger(k)||k<1||k>=n||n>512||raw.some(row=>row.length!==2||!row.every(Number.isFinite)))
    throw Error('Choose two complete variables, a K-NN graph and at most 512 observations.');
  const values=[0,1].map(j=>{
    const a=raw.map(r=>r[j]!);
    if(transform==='raw')return a;
    const mu=a.reduce((s,v)=>s+v,0)/n;
    const sd=Math.sqrt(a.reduce((s,v)=>s+(v-mu)**2,0)/(n-1));
    if(!(sd>0))throw Error('Standardization requires non-constant variables.');
    return a.map(v=>(v-mu)/sd);
  });
  const x=values[0]!,y=values[1]!;
  const points=raw.map((_,i):[number,number]=>[x[i]!,y[i]!]);
  const near=points.map(([a,b],i)=>{
    const distance=points.map(([u,v])=>(a-u)**2+(b-v)**2);
    return new Set(distance.map((_,j)=>j).filter(j=>j!==i).sort((j,l)=>distance[j]!-distance[l]!||j-l).slice(0,k));
  });
  const degree=Array<number>(n).fill(0),edges:[number,number,number][]=[];
  for(let i=0;i<n;i++)for(let j=0;j<i;j++){
    const a=+near[i]!.has(j),b=+near[j]!.has(i);
    const w=affinity==='mutual'?a*b:(a+b)/2;
    if(w){degree[i]!+=w;degree[j]!+=w;edges.push([j,i,w]);}
  }
  return {points,degree,edges};
}

export function spiralCuts(graph:Graph,labels:number[]){
  if(graph.points.length!==labels.length||labels.some(v=>v!==1&&v!==2))
    throw Error('Two cluster memberships are required.');
  const crossing=graph.edges.filter(([i,j])=>labels[i]!==labels[j]);
  const endpoints=[...new Set(crossing.flatMap(([i,j])=>[i,j]))].sort((a,b)=>a-b);
  const volumes:[number,number]=[0,0],slots:number[][]=[[],[]];
  labels.forEach((g,i)=>{volumes[g-1]!+=graph.degree[i]!;slots[g-1]!.push(i)});
  if(volumes.some(v=>v===0))throw Error('A group has zero volume. Increase the neighbor count.');
  const cut=crossing.reduce((sum,[,,w])=>sum+w,0);
  return {slots,volumes,cut,crossing,endpoints,ncut:cut/volumes[0]+cut/volumes[1]};
}

export function compareSpiralClusters(graph:Graph,{kmeans,pam,spectral}:{kmeans:unknown;pam:unknown;spectral:unknown}){
  const labels=(v:unknown)=>isList(v)&&v.every(finite);
  if(!isRecord(kmeans)||!labels(kmeans.labels)||!finite(kmeans.ratio)||
     !isRecord(pam)||!labels(pam.values)||!isRecord(pam.distances)||!finite(pam.distances.betweenRatio)||
     !isRecord(spectral)||!labels(spectral.values)||!isRecord(spectral.statistics)||!finite(spectral.statistics.ratio)||
     !isRecord(spectral.metrics)||!finite(spectral.metrics.ncut))throw Error('Incomplete cluster fit.');
  const fits=[
    {name:'kmeans',labels:kmeans.labels,ratio:kmeans.ratio},
    {name:'pam',labels:pam.values,ratio:pam.distances.betweenRatio},
    {name:'spectral',labels:spectral.values,ratio:spectral.statistics.ratio}
  ].map(r=>({...r,...spiralCuts(graph,r.labels)}));
  if(graph.edges.length!==spectral.statistics.edges||Math.abs(fits[2]!.ncut-spectral.metrics.ncut)>1e-10)
    throw Error('The graph and the fitted model differ. Check distance ties and the active transformation.');
  return fits;
}
