// A component is a path-connected subset. Directed weights use weak
// connectivity. A one-way link still joins its two endpoints.
export function components120(rows){
  const roots=new Int32Array(rows.length).fill(-1);
  function root(i){
    while(roots[i]>=0){
      if(roots[roots[i]]>=0)roots[i]=roots[roots[i]];
      i=roots[i];
    }
    return i;
  }
  rows.forEach((row,i)=>{
    for(const j of row){
      let a=root(i),b=root(j);
      if(a===b)continue;
      if(roots[a]>roots[b])[a,b]=[b,a];
      roots[a]+=roots[b];
      roots[b]=a;
    }
  });
  const groups=new Map();
  for(let i=0;i<roots.length;i++){
    const id=root(i);
    if(!groups.has(id))groups.set(id,[]);
    groups.get(id).push(i);
  }
  return [...groups.values()].sort((a,b)=>b.length-a.length||a[0]-b[0]);
}

// For an automatic band the maximum nearest-neighbor distance is already
// present in the graph. Computing it here also recovers old saved projects
// whose parameter object deliberately omitted an explicit cutoff.
export function automatic120(values){
  let threshold=0;
  if(!values?.length)return null;
  for(const row of values){
    if(!row.length)return null;
    let nearest=Infinity;
    for(const v of row)nearest=Math.min(nearest,v);
    threshold=Math.max(threshold,nearest);
  }
  return threshold;
}

export function units120(p,epsg){
  if(p.metric==='km'||p.metric==='mi')return p.metric;
  if(p.fields?.length){
    if(p.transform&&p.transform!=='raw')return 'Transformed variables';
    return p.source==='xy'&&['m','km','mi','ft'].includes(p.xyUnits)?p.xyUnits:'Field units';
  }
  switch(p.epsg||epsg){
    case 4326:return 'Degrees';
    case 3435:return 'US survey feet';
    default:return p.epsg||epsg?'m':'Map units';
  }
}
