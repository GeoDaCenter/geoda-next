// One slot per source row, including missing values and islands.
// Applying another filter never changes the permutation experiment.
export const levels=[.05,.01,.001,.0001,.00001];
const greens=['#b9eba3','#7ece84','#42aa61','#168347','#004529','#00321c'];
const special=[[-1,'Neighborless','#989eac'],[-2,'Undefined','#f5ecd7']];
export function screen(result,cutoff){
  if(!Number.isFinite(cutoff)||cutoff<0||cutoff>1)throw Error('Invalid significance filter.');
  const floor=1/(result.permutations+1);
  const thresholds=[cutoff,...levels.filter(p=>p<cutoff&&p>=floor)];
  const cuts=Array(thresholds.length+1).fill(0);
  const counts=Array(result.labels.length).fill(0),cores=[];
  const significance=[],cluster=[];
  result.p.forEach((p,i)=>{
    const q=result.quadrant[i];
    if(q===0&&p===null){significance.push(0);cluster.push(0);cuts[0]++;counts[0]++;return}
    if(q<0||!Number.isFinite(p)){significance.push(q===-1?-1:-2);cluster.push(significance[i]);return}
    let bin=0;
    while(bin<thresholds.length&&p<=thresholds[bin])bin++;
    significance.push(bin);cuts[bin]++;
    cluster.push(bin?q:0);counts[cluster[i]]++;
    if(bin)cores.push(i);
  });
  function legend(classes,labels,colors,tally){
    const values=labels.map((label,i)=>({i,label,color:colors[i],n:tally[i]}));
    for(const [i,label,color] of special){
      const n=classes.reduce((sum,v)=>sum+(v===i),0);
      if(n)values.push({i,label,color,n});
    }
    return values;
  }
  const labels=['Not Significant',...thresholds.map(t=>'p ≤ '+Number(t.toPrecision(6)))];
  const offset=levels.filter(x=>x>cutoff).length;
  const colors=[result.colors[0],...thresholds.map((_,i)=>greens[offset+i])];
  return {cluster,significance,counts,cuts,cores,cutoff,floor,
    legends:{cluster:legend(cluster,result.labels,result.colors,counts),significance:legend(significance,labels,colors,cuts)}};
}

export function outputs(result,view){
  const values=[result.local,view.cluster.map(c=>c<0?null:c),result.p];
  return result.save.map((field,i)=>({field,label:['Local statistic','Cluster ID','Pseudo p-value'][i],values:values[i]}))
    .filter(x=>x.field).concat(result.extra||[]);
}

// Resolve horizontal and vertical classes once, keeping original row slots.
// GeoDa draws high vertical categories at the top.
export function facets(x,y){
  const cols=x.theme.legend.length,rows=y?.theme.legend.length||1;
  const groups=Array.from({length:cols*rows},(_,i)=>{
    const col=i%cols,row=rows-1-Math.floor(i/cols);
    return {label:[x.theme.legend[col].label,y?.theme.legend[row].label].filter(Boolean).join(' · '),slots:[]};
  });
  x.classes.forEach((c,i)=>{
    const r=y?y.classes[i]:0;
    if(c!=null&&r!=null)groups[(rows-1-r)*cols+c]?.slots.push(i);
  });
  return {cols,groups};
}
