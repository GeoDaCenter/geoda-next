// §4.5. Compare the same number of directed links for both layouts.
export function neighborCoverage(a: number[][],b: number[][],k=6){
  if(!a.length||a.length!==b.length||!Number.isInteger(k)||k<1||k>=a.length)
    throw Error('Choose fewer neighbors than observations on corresponding rows.');
  const nearest=(p: number[][],i: number)=>p.map((point,j): [number,number]=>
    [j,i===j?Infinity:(p[i]![0]!-point[0]!)**2+(p[i]![1]!-point[1]!)**2])
    .sort((a,b)=>a[1]-b[1]||a[0]-b[0]).slice(0,k).map(v=>v[0]);
  const neighbors=a.map((_,i)=>{
    const second=nearest(b,i);
    return nearest(a,i).filter(j=>second.includes(j)).sort((x,y)=>x-y);
  });
  const links=neighbors.reduce((s,v)=>s+v.length,0);
  return {k,links,neighbors,coverage:100*links/(k*a.length)};
}
