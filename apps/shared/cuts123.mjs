import {regionSpec} from './regionalViews.cjs';
// Compare two cut rules on one and the same spanning tree. Use endpoint
// pairs rather than edge array positions or numeric cluster labels.
export const edgeId123=(i,j)=>i<j?i+':'+j:j+':'+i;
export function counterpart123(o,x){
  const method=o.linkage==='first'?'skater':'schc';
  return regionSpec({kind:method,fields:x,options:{...o,method}});
}
export function cuts123(redcap,other){
  const {edges,values,k}=redcap;
  if(other.values.length!==values.length||k!==other.k||edges.length!==other.edges.length||
    edges.length!==values.length-1)throw Error('Choose equal numbers of groups on a connected tree.');
  const base=new Set(other.edges.map(([i,j])=>edgeId123(i,j)));
  const common=[],red=[],alternative=[];
  for(const [i,j] of edges){
    if(!base.delete(edgeId123(i,j)))throw Error('Different spanning trees. Check the linkage and spatial weights.');
    const a=values[i]!==values[j],b=other.values[i]!==other.values[j];
    if(a||b)(a&&b?common:a?red:alternative).push([Math.min(i,j),Math.max(i,j)]);
  }
  if(common.length+red.length!==k-1||red.length!==alternative.length)
    throw Error('Some groups are not connected in this tree.');
  const endpoints=edges=>[...new Set(edges.flat())].sort((a,b)=>a-b);
  return {common,red,alternative,matching:endpoints(common),different:endpoints([...red,...alternative])};
}
