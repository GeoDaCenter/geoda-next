import {finite,isList,isInteger,isRecord,isStringList,safeInteger,oneOf} from './guards.ts';
import type {Definition} from './plot-options.ts';
import type {RunModel} from './types.ts';
export type LocalFit={p:(number|null)[];quadrant:number[];labels:string[];colors:string[];permutations:number;kind:string;save?:string[]};
export type LocalLegend={i:number;label:string;color:string;n:number;paletteIndex?:number;threshold?:number};
type Output={field:string;label:string;values:(number|null)[]};
type AxisEntry={label:string;color?:string;ranks?:{min?:number;max?:number}};
type Axis={classes:(number|null)[];theme:{field:string;method:string;breaks:number[];text?:boolean;legend:AxisEntry[]}};
type Recipe={horizontalField?:string|undefined;hm?:string;hk?:number;verticalField?:string|undefined;vm?:string;vk?:number;
  syncX?:boolean;syncY?:boolean;axisDigits?:number;conditionalWindow?:boolean};
type Partition={cols:number;rows:number;groups:{label:string;slots:number[];cell?:number}[];
  axes:{labels?:string[]}[];recipe:Recipe};
function readAxis(value:unknown):Axis{
  const invalid=()=>{throw Error('Invalid conditional classification.')};
  if(!isRecord(value)||!isRecord(value.theme)||!isList(value.classes)||!value.classes.every(v=>v===null||isInteger(v)))return invalid();
  const {field,method,legend,breaks=[],text}=value.theme;
  if(typeof field!=='string'||typeof method!=='string'||!isList(breaks)||!breaks.every(finite)||!isList(legend)||
    !legend.every((v):v is AxisEntry=>isRecord(v)&&typeof v.label==='string'&&(v.color==null||typeof v.color==='string')&&
      (v.ranks==null||isRecord(v.ranks)&&(v.ranks.min==null||finite(v.ranks.min))&&(v.ranks.max==null||finite(v.ranks.max)))))return invalid();
  return {classes:value.classes,theme:{field,method,breaks,legend,text:!!text}};
}
import {plotClass} from './plot-options.ts';

// Freeze the reference independently of the live brush. A missing value
// is untested, so it cannot count as a match-only observation.
export function matchReference(data:{keys:string[];columns:Record<string,number[]>},settings:Record<string,unknown>){
  const {matchPanel,matchKeys,compareField,matchOperator,matchValue}=settings;
  let cluster:number[],title:string,label:string;
  if(matchPanel==='selection'){
    if(!isStringList(matchKeys)||!matchKeys.length)return null;
    const snapshot=new Set(matchKeys);
    cluster=data.keys.map(k=>Number(snapshot.has(k)));
    if(cluster.reduce((sum,n)=>sum+n,0)!==snapshot.size)return null;
    title='Reference selection';label='Selected';
  }else if(matchPanel==='field'){
    if(!finite(matchValue)||typeof compareField!=='string'||!oneOf(matchOperator,['eq','le','ge','lt','gt'])||!Object.hasOwn(data.columns,compareField))return null;
    const values=data.columns[compareField]!;
    const test={eq:(x:number)=>x===matchValue,le:(x:number)=>x<=matchValue,ge:(x:number)=>x>=matchValue,lt:(x:number)=>x<matchValue,gt:(x:number)=>x>matchValue}[matchOperator];
    cluster=data.keys.map((_,i)=>Number.isFinite(values[i])?Number(test(values[i]!)):-2);
    title=compareField;label='Meets condition';
  }else return null;
  const cores=cluster.flatMap((v,i)=>v===1?[i]:[]);
  const omitted=cluster.filter(v=>v===-2).length;
  const legend=[{i:0,label:'Outside',color:'#eeeeee',n:cluster.length-cores.length-omitted},
    {i:1,label,color:'#32699c',n:cores.length}];
  if(omitted)legend.push({i:-2,label:'Missing',color:'#f5ecd7',n:omitted});
  return {cluster,cores,title,omitted,legends:{cluster:legend}};
}
export function matchGroups(result:{p:(number|null)[]},cutoff:number,view?:{cluster:number[];cores:number[]}|null){
  const all=result.p.flatMap((p,i)=>p!=null&&p<=cutoff?[i]:[]);
  if(!view)return {all};
  const matched=new Set(all);
  return {all,both:all.filter(i=>view.cluster[i]!>0),only:all.filter(i=>view.cluster[i]===0),
    reference:view.cores.filter(i=>!matched.has(i)),omitted:all.filter(i=>view.cluster[i]!<0)};
}

// A linked significance map may change inference, never the source variables or weights.
export function inferenceAction(action:unknown){
  if(!isRecord(action))return false;
  const keys=Object.keys(action),{threshold,permutations,seed,ranges}=action;
  if(keys.includes('threshold'))return keys.every(k=>k==='threshold'||k==='correction')&&
    (action.correction===undefined||oneOf(action.correction,['alpha','bonferroni','fdr']))&&
    finite(threshold)&&threshold>0&&threshold<=1;
  return keys.every(k=>['permutations','seed','ranges'].includes(k))&&
    isInteger(permutations)&&permutations>=9&&permutations<=99999&&
    (seed===undefined||safeInteger(seed)&&seed>=0)&&
    (ranges===undefined||isInteger(ranges)&&ranges>=1&&ranges<=256);
}

// Preserve the MLJC correction population when changing alpha without resampling.
export function filterParams(result:{p:(number|null)[];joinPopulation?:number|null},alpha:number){
  const {p,joinPopulation}=result;
  return joinPopulation==null?{p,alpha}:{p,alpha,joinPopulation};
}

export const levels=[.05,.01,.001,.0001,.00001];
const greens=['#b9eba3','#7ece84','#42aa61','#168347','#004529','#00321c'];
const special:[number,string,string][]=[[-1,'Neighborless','#989eac'],[-2,'Undefined','#f5ecd7']];
// One slot per source row, including missing values and islands.
// Applying another filter never changes the permutation experiment.
export function screen(result:LocalFit,cutoff:number){
  if(!Number.isFinite(cutoff)||cutoff<0||cutoff>1)throw Error('Invalid significance filter.');
  const floor=1/(result.permutations+1);
  // AbstractClusterMap displays one band for a custom cutoff. Presets
  // retain their original palette slots and omit unreachable levels.
  const preset=levels.includes(cutoff);
  const thresholds=preset?levels.filter(p=>p<=cutoff&&p>=floor):[cutoff];
  const cuts=Array<number>(thresholds.length+1).fill(0);
  const counts=Array<number>(result.labels.length).fill(0),cores:number[]=[];
  const significance:number[]=[],cluster:number[]=[];
  result.p.forEach((p,i)=>{
    const q=result.quadrant[i];
    if(!isInteger(q))throw Error('Missing local category.');
    if(q===0&&p===null){significance.push(0);cluster.push(0);cuts[0]!++;counts[0]!++;return}
    if(q<0||!finite(p)){significance.push(q===-1?-1:-2);cluster.push(significance[i]!);return}
    let bin=0;
    while(bin<thresholds.length&&p<=thresholds[bin]!)bin++;
    significance.push(bin);cuts[bin]!++;
    cluster.push(bin?q:0);counts[bin?q:0]!++;
    if(bin)cores.push(i);
  });
  function legend(classes:number[],labels:string[],colors:string[],tally:number[]):LocalLegend[]{
    const values=labels.map((label,i)=>({i,label,color:colors[i]!,n:tally[i]!}));
    for(const [i,label,color] of special){
      const n=classes.reduce((sum,v)=>sum+Number(v===i),0);
      if(n)values.push({i,label,color,n});
    }
    return values;
  }
  const labels=['Not Significant',...thresholds.map(t=>'p ≤ '+(preset?t:t>=1e-6?t.toFixed(6):Number(t.toPrecision(6))))];
  // MLJCMapCanvas uses its dark green (p = 0.001) for a custom band.
  const offset=preset?levels.indexOf(cutoff):result.save?.[0]==='JC'?2:0;
  const colors=[result.colors[0]!,...thresholds.map((_,i)=>greens[offset+i]!)];
  const bands=legend(significance,labels,colors,cuts).map(row=>row.i>0?
    {...row,paletteIndex:row.i+offset,threshold:thresholds[row.i-1]!}:row);
  return {cluster,significance,counts,cuts,cores,cutoff,floor,
    neighborless:bands.find(row=>row.i===-1)?.n??0,
    legends:{cluster:legend(cluster,['getis','getisStar'].includes(result.kind)?['Not Significant','High','Low']:result.labels,result.colors,counts),significance:bands}};
}

export function outputs(result:{save:string[];extra:Output[];p:(number|null)[];local:(number|null)[]},view:{cluster:number[]}):Output[]{
  // The join save dialog and both command hosts use JC, NN, PP_VAL in this order.
  if(result.save[0]==='JC'){
    const [neighbors,...indicators]=result.extra;
    return [{field:'JC',label:'Local Join Count',values:result.local},neighbors!,
      {field:'PP_VAL',label:'Pseudo p-value',values:result.p},...indicators];
  }
  const values=[result.local,view.cluster.map(c=>c<0?null:c),result.p];
  return result.save.map((field,i)=>({field,label:['Local statistic','Cluster ID','Pseudo p-value'][i]!,values:values[i]!}))
    .filter(x=>x.field).concat(result.extra||[]);
}

// Resolve horizontal and vertical classes once, keeping original row slots.
// GeoDa draws high vertical categories at the top.
export function facets(x:Axis,y?:Axis|null){
  if(y&&y.classes.length!==x.classes.length)throw Error('Mismatched conditional columns.');
  const cols=x.theme.legend.length,rows=y?.theme.legend.length||1;
  if(!cols||!rows||cols*rows>4096)throw Error('Choose a smaller conditional grid.');
  const groups=Array.from({length:cols*rows},(_,i)=>{
    const col=i%cols,row=rows-1-Math.floor(i/cols);
    return {label:[x.theme.legend[col]!.label,y?.theme.legend[row]!.label].filter(Boolean).join(' · '),slots:[] as number[]};
  });
  const cells=x.classes.map((c,i)=>{
    const r=y?y.classes[i]:0;
    if(c==null||r==null)return null;
    if(!Number.isInteger(c)||!Number.isInteger(r)||c<0||c>=cols||r<0||r>=rows)
      throw Error('Invalid conditional class.');
    const index=(rows-1-r)*cols+c;
    groups[index]!.slots.push(i);
    return index;
  });
  // Rust appends a selectable No data class after the numeric intervals.
  const missing=cells.filter((cell,i)=>cell===null||
    !x.theme.text&&x.classes[i]!>x.theme.breaks.length||y&&!y.theme.text&&y.classes[i]!>y.theme.breaks.length).length;
  return {cols,rows,groups,cells,missing};
}

// Always rebuild membership from the current dataset. Projects store only axis options.
export async function lisaPartition(options:Recipe|undefined|null,query:RunModel,profiles:Definition[]=[],numeric?:string[]){
  if(!options?.horizontalField&&!options?.verticalField)return null;
  const {horizontalField,hm,hk,verticalField,vm,vk}=options;
  const recipe:Recipe={...(horizontalField?{horizontalField,hm,hk}:{}),...(options.axisDigits!=null?{axisDigits:options.axisDigits}:{}),...(options.conditionalWindow?{conditionalWindow:true}:{}),...(verticalField?{verticalField,vm,vk}:{})};
  for(const key of ['syncX','syncY'] as const)if(options[key]!=null)recipe[key]=options[key];
  const preview=async(field:string,method:string|undefined,k:number|undefined,axis:'h'|'v'):Promise<Axis>=>{
    if(!method)throw Error('Missing classification method.');
    if(numeric&&!numeric.includes(field)){
      if(method!=='unique')throw Error('Text conditions require Unique Values.');
      return readAxis(await query({model:'lisa_text_axis',options:{field}}));
    }
    if(method!=='none'){
      const profile=profiles.find(p=>'custom:'+p.title===method);
      if(!profile&&method?.startsWith('custom:'))throw Error('Unknown custom classification');
      const options=plotClass(field,method,k??5,profile)!;
      if(profile)recipe[axis==='h'?'hk':'vk']=options.k;
      return readAxis(await query({model:'category_preview',options}));
    }
    const {keys}=await query({model:'category_preview',options:{field,method:'geoquantile',k:2}});
    if(!isStringList(keys))throw Error('Invalid classification keys.');
    return {classes:keys.map(()=>0),theme:{field,method,breaks:[],legend:[{label:field}]}};
  };
  const y=verticalField?await preview(verticalField,vm,vk,'v'):null;
  const x:Axis=horizontalField?await preview(horizontalField,hm,hk,'h'):
    {classes:y!.classes.map(()=>0),theme:{field:'',method:'none',breaks:[],legend:[{label:''}]}};
  const axes=[horizontalField&&x,y].filter((a):a is Axis=>!!a).map(({theme:{field,method,breaks=[],legend,text}})=>({
    field,method,breaks,...(text?{text:true}:{}),...(method==='unique'?{labels:legend.map(item=>item.label)}:{}),
    // Classic GetBreakVal labels a quantile boundary midway between observed
    // neighbors. The interpolation cut still governs membership and ties.
    ...(method==='geoquantile'?{ticks:breaks.map((cut,i)=>{
      const lo=legend[i]?.ranks?.max,hi=legend[i+1]?.ranks?.min;
      return lo==null?hi??cut:hi==null?lo:lo/2+hi/2;
    })}:{})
  }));
  const legends={h:x.theme.legend,v:y?.theme.legend};
  return {...facets(x,y),recipe,axes,legends,title:axes.map(a=>a.field).join(' × ')};
}

// A sheet is a viewport on the original row-major matrix. Brushing, row
// queries, and project state always use the global identifiers.
export function lisaSheet<T extends Partition>(split:T|null|undefined,page:number){
  if(!split)return null;
  const w=split.cols>11?4:split.cols,h=split.rows>11?6:split.rows;
  const across=Math.ceil(split.cols/w),pages=across*Math.ceil(split.rows/h);
  if(pages===1)return split;
  const index=Math.min(page,pages-1);
  const left=index%across*w,top=Math.floor(index/across)*h;
  const cols=Math.min(w,split.cols-left),rows=Math.min(h,split.rows-top);
  const groups=Array.from({length:cols*rows},(_,i)=>{
    const cell=(top+Math.floor(i/cols))*split.cols+left+i%cols;
    return {...split.groups[cell]!,cell};
  });
  const axes=split.axes.map((a,i)=>{
    if(!a.labels)return a;
    const y=i===1||!split.recipe.horizontalField;
    const first=y?split.rows-top-rows:left;
    return {...a,labels:a.labels.slice(first,first+(y?rows:cols))};
  });
  return {...split,cols,rows,groups,axes,sheet:{index,pages,left,top,cols,rows}};
}

export function cellSummary(split:Partition&{missing:number},view:{legends:Record<string,LocalLegend[]>;cluster:number[]}){
  const {axes,cols,rows,missing}=split;
  const groups=split.groups.map(({label,slots},cell)=>{
    const counts=Object.fromEntries(view.legends.cluster!.map(row=>[row.i,0]));
    for(const i of slots)counts[view.cluster[i]!]!++;
    return {cell,label,total:slots.length,counts};
  });
  return {axes,cols,rows,missing,groups};
}
