import type {PcaResult} from './modelResults.ts';
import type {StudyData} from './types.ts';
type Pair=[number,number];
import {summarizeInput} from './pca-report.ts';

// The two-dimensional example is independent of the fitted data.
// Store eigenvectors as columns, as in the shared Rust PCA result.
export function symmetric2(a:number,b:number,d:number):{matrix:Pair[];lambda:Pair;basis:Pair[]}{
  if(![a,b,d].every(Number.isFinite))throw Error('Enter finite matrix coefficients.');
  const mid=a/2+d/2,rad=Math.hypot(a/2-d/2,b);
  const theta=Math.atan2(b,a/2-d/2)/2;
  const c=Math.cos(theta),s=Math.sin(theta);
  return {matrix:[[a,b],[b,d]],lambda:[mid+rad,mid-rad],basis:[[c,s],[-s,c]]};
}

export function transform2(fit:ReturnType<typeof symmetric2>,v:number[]){
  const {matrix,lambda,basis}=fit;
  const product=matrix.map(([x,y])=>v[0]!*x+v[1]!*y);
  const projection=basis.map(([x,y])=>v[0]!*x+v[1]!*y);
  const spectral=v.map((_,i)=>basis.reduce((sum,col,j)=>sum+col[i]!*lambda[j]!*projection[j]!,0));
  return {product,spectral};
}

// Read only two observed columns and one row of scores. Materializing U,
// a full reconstruction, or n-by-n projection matrices is unnecessary.
export function factors(data:Pick<StudyData,'keys'|'columns'>,fields:string[],result:PcaResult,transform:string){
  const stats=summarizeInput(data.columns,fields);
  const n=data.keys.length;
  const {eigenvalues,loadings,remaining}=result.pca;
  const offset=(i:number)=>result.pca.offsets?.[i]??stats[i]!.mean;
  const scale=(i:number)=>result.pca.scales?.[i]??(transform==='z'?stats[i]!.sd:1);
  const divisor=result.pca.divisor??(n-1);
  const value=(i:number,row:number)=>(data.columns[fields[i]!]![row]!-offset(i))/scale(i);
  const score=(k:number,row:number)=>k<2?result.coordinates[row]![k]!:remaining[k-2]![row]!;
  function covariance(i:number,j:number){
    let sum=0;
    for(let r=0;r<n;r++)sum+=value(i,r)*value(j,r);
    return sum/divisor;
  }
  function inspect(row:number,i:number,j:number,keep:number){
    let spectral=0,estimate=0;
    const terms=loadings.map((v,k)=>{
      const lambda=eigenvalues[k]!;
      const sigma=Math.sqrt(Math.max(0,lambda)*divisor);
      const t=score(k,row);
      const u=sigma>0?t/sigma:null;
      const add=t*v[i]!;
      const cross=v[i]!*lambda*v[j]!;
      if(k<keep){
        estimate+=add;
        spectral+=cross;
      }
      return {lambda,sigma,u,v:v[i]!,w:v[j]!,add,cross};
    });
    const original=data.columns[fields[i]!]![row]!;
    return {terms,spectral,estimate,input:value(i,row),original,
      restored:estimate*scale(i)+offset(i),share:result.pca.cumulative[keep-1]!};
  }
  return {covariance,inspect};
}
