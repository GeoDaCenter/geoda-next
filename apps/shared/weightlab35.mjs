// Compute one sparse row at a time. A binary distance matrix stores actual
// distances in GWT, even though its analysis weights are 0/1.
export function rowWeights(matrix,source,weighted){
  const links=matrix.neighbors[source];
  const stored=weighted?matrix.values?.[source]:null;
  const sum=stored?stored.reduce((total,w)=>total+w,0):links.length;
  return {links,sum,standardized:links.map((_,p)=>sum?(stored?.[p]??1)/sum:null)};
}
export function secondOrder(matrix,source){
  const direct=new Set(matrix.neighbors[source]);
  direct.delete(source);
  const second=new Set();
  let loops=0,shortcuts=0,repeated=0;
  for(const i of direct){
    for(const j of matrix.neighbors[i]){
      if(i===j)continue;
      if(j===source)loops++;
      else if(direct.has(j))shortcuts++;
      else if(second.has(j))repeated++;
      else second.add(j);
    }
  }
  return {direct:[...direct],second:[...second],loops,shortcuts,repeated};
}
export function longLinks(matrix,minimum){
  let max=-Infinity,from,to,n=0;
  const slots=new Set();
  for(const [i,row] of matrix.neighbors.entries()){
    for(const [p,j] of row.entries()){
      if(i===j)continue;
      const d=matrix.values[i][p];
      if(d>max){max=d;from=i;to=j;}
      if(d>=minimum){slots.add(i);slots.add(j);n++;}
    }
  }
  return {max,from,to,n,slots:[...slots]};
}
