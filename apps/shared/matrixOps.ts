// One source for Make Symmetric, two or more for set operations.
// The shared Rust distance22 planner computes links and rechecks IDs.
export function matrixOperation(method: 'intersection'|'union'|'inclusive'|'mutual'|'average',matrices: string[],entries: {name: string; id: string}[]){
  const many=method==='intersection'||method==='union';
  if(!Array.isArray(matrices)||(many?matrices.length<2:matrices.length!==1)||
    new Set(matrices).size!==matrices.length)throw Error('Check the number of distinct source matrices.');
  const [left,right,...additional]=matrices;
  const id=entries.find(m=>m.name===left)?.id;
  if(!id||matrices.some(n=>entries.find(m=>m.name===n)?.id!==id))
    throw Error('Choose matrices with the same ID variable.');
  return {id,kind:'distance',params:{method,left,...(many&&{right,additional})}};
}
