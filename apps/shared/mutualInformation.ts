// Observation counts, not counts of unordered pairs, form the contingency
// table. A term may be negative even though mutual information is nonnegative.
export function mutualInformation(counts: number[][],bits=false){
  const cols=counts[0]?.length;
  if(!cols||counts.some(row=>row.length!==cols||row.some(v=>!Number.isSafeInteger(v)||v<0)))
    throw Error('A rectangular table of nonnegative counts is required.');
  const sum=(v: number[])=>v.reduce((a,b)=>a+b,0);
  const rows=counts.map(sum),columns=counts[0]!.map((_,j)=>sum(counts.map(row=>row[j]!)));
  const n=sum(rows);
  if(!Number.isSafeInteger(n)||[...rows,...columns].some(v=>!v))throw Error('Empty classes are not supported.');
  const log=bits?Math.log2:Math.log;
  const entropy=(totals: number[])=>sum(totals.map(v=>-v/n*log(v/n)));
  const terms=counts.map((row,i)=>row.map((observed,j)=>{
    const expected=rows[i]!*columns[j]!/n;
    const contribution=observed?observed/n*log(observed/expected):0;
    return {i,j,observed,expected,contribution};
  }));
  const byRow=terms.map(row=>sum(row.map(c=>c.contribution)));
  const mi=sum(byRow),h=[entropy(rows),entropy(columns)];
  const max=Math.max(...h),nid=max?Math.min(1,Math.max(0,1-mi/max)):0;
  return {rows,columns,n,terms,byRow,mi,h,nid};
}
