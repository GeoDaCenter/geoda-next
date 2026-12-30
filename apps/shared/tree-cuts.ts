// Evaluate cuts on the final forest only. A blocked forest does not rule out
// other trees or a different sequence of earlier splits.
export type TreePartition = {values: number[]; edges: number[][]; k: number};
export function inspectTreeCuts(r: TreePartition,o: {minSize: number;bound: number},field?: number[]){
  const n=r.values.length,minimum=Number(o.minSize),bound=Number(o.bound);
  if(n>512||!(minimum>=1&&bound>=0)||bound>0&&
    (!field||field.length!==n||field.some(v=>!Number.isFinite(v)||v<0)))
    throw Error('Check the minimum size and the complete bound variable for up to 512 rows.');
  const links=Array.from({length:n},(): number[]=>[]);
  const edges: [number,number][]=[];
  for(const [a,b] of r.edges){
    if(a===undefined||b===undefined||!links[a]||!links[b])throw Error('Invalid forest edge.');
    if(r.values[a]!==r.values[b])continue;
    edges.push([Math.min(a,b),Math.max(a,b)]);
    links[a].push(b);links[b].push(a);
  }
  if(edges.length!==n-r.k)throw Error('The retained tree and partition differ.');
  function side(root: number,other: number){
    const slots=[root];
    const seen=new Set([root,other]);
    let sum=0;
    for(const i of slots){
      if(bound>0)sum+=field![i]!;
      for(const j of links[i]!)if(!seen.has(j)){seen.add(j);slots.push(j)}
    }
    const size=slots.length;
    return {slots:slots.sort((a,b)=>a-b),size,sum,
      short:Math.max(0,minimum-size),deficit:Math.max(0,bound-sum)};
  }
  const cuts=edges.map(([a,b])=>{
    const children=[side(a,b),side(b,a)];
    const score=(p: ReturnType<typeof side>)=>Math.min(p.size/minimum,bound>0?p.sum/bound:Infinity);
    children.sort((x,y)=>score(x)-score(y));
    const valid=children.every(c=>!c.short&&!c.deficit);
    return {edge:[a,b] as [number,number],group:r.values[a]!,valid,children,score:score(children[0]!)};
  }).sort((a,b)=>b.score-a.score||a.edge[0]-b.edge[0]||a.edge[1]-b.edge[1]);
  const eligible=cuts.filter(c=>c.valid).length;
  return {eligible,blocked:cuts.length-eligible,cuts};
}
