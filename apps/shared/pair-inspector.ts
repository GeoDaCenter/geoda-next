import type {StudyData} from './types.ts';
type PairResult={coordinates:number[][];mds:{history:{norms:number[];total:number;target:string};scales?:number[];third?:number[]|null}};
import {summarizeInput} from './pca-report.ts';

// Avoid n² allocation even when the full fit report is disabled. Work on
// the original axes, independent of projection, rotation and viewing scale.
export function pairInspector(data:Pick<StudyData,'keys'|'columns'>,fields:string[],transform:string,result:PairResult){
  const stats=summarizeInput(data.columns,fields);
  const {norms,total,target}=result.mds.history;
  const n=data.keys.length;
  const value=(field:string,j:number,row:number)=>(data.columns[field]![row]!-stats[j]!.mean)/(result.mds.scales?.[j]??(transform==='z'?stats[j]!.sd:1));
  return (i:number,k:number)=>{
    if(![i,k].every(r=>Number.isInteger(r)&&r>=0&&r<n)) return null;
    let gram=0,squared=0,l1=0;
    fields.forEach((field,j)=>{
      const a=value(field,j,i),b=value(field,j,k);
      gram+=a*b;
      squared+=(a-b)**2;
      l1+=Math.abs(a-b);
    });
    const row=norms[i]!+total/n,col=norms[k]!+total/n,grand=2*total/n;
    const centered=-(squared-row-col+grand)/2;
    const projected=result.coordinates[i]!.reduce((s,v,j)=>s+(v-result.coordinates[k]![j]!)**2,0)
      + (result.mds.third?(result.mds.third[i]!-result.mds.third[k]!)**2:0);
    return {gram,squared,row,col,grand,centered,projected:Math.sqrt(projected),
      target:target==='L2'?Math.sqrt(squared):target==='L2²'?squared:Math.sqrt(l1)};
  };
}
