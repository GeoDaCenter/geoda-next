import type {TreePartition} from './tree-cuts.ts';
type Edge = [number,number];
import {regionSpec} from './regionalViews.ts';
// Compare two cut rules on one and the same spanning tree. Use endpoint
// pairs rather than edge array positions or numeric cluster labels.
export const treeEdgeId=(i: number,j: number)=>i<j?i+':'+j:j+':'+i;
export function counterpartTree(o: {linkage: string},x: string[]){
  const method=o.linkage==='first'?'skater':'schc';
  return regionSpec({kind:method,fields:x,options:{...o,method}});
}
export function compareTreeCuts(redcap: TreePartition,other: TreePartition){
  const {edges,values,k}=redcap;
  if(other.values.length!==values.length||k!==other.k||edges.length!==other.edges.length||
    edges.length!==values.length-1)throw Error('Choose equal numbers of groups on a connected tree.');
  function pair([i,j]: number[]): Edge{
    if(i===undefined||j===undefined||!Number.isInteger(i)||!Number.isInteger(j)||i<0||j<0||i>=values.length||j>=values.length)
      throw Error('Invalid spanning tree edge.');
    return [i,j];
  }
  const base=new Set(other.edges.map(edge=>treeEdgeId(...pair(edge))));
  const common: Edge[]=[],red: Edge[]=[],alternative: Edge[]=[];
  for(const edge of edges){
    const [i,j]=pair(edge);
    if(!base.delete(treeEdgeId(i,j)))throw Error('Different spanning trees. Check the linkage and spatial weights.');
    const a=values[i]!==values[j],b=other.values[i]!==other.values[j];
    if(a||b)(a&&b?common:a?red:alternative).push([Math.min(i,j),Math.max(i,j)]);
  }
  if(common.length+red.length!==k-1||red.length!==alternative.length)
    throw Error('Some groups are not connected in this tree.');
  const endpoints=(edges: Edge[])=>[...new Set(edges.flat())].sort((a,b)=>a-b);
  return {common,red,alternative,matching:endpoints(common),different:endpoints([...red,...alternative])};
}
