import React from 'react';

type NullModel = {variance: number; z: number; lower: number; upper: number; twoSided: number};
type MoranInferenceValue = {
  pairs: {slots: number[]; product: number; weight: number; gap: number; values: number[]}[];
  i: number;
  c: number;
  n: number;
  meanGap: number;
  expected: number;
  s0: number;
  s1: number;
  s2: number;
  b2: number;
  signs: Record<string, number>[];
  incidence: number[];
  normal: NullModel;
  random: NullModel;
};


const number=(x: number,places=5)=>Number.isFinite(x)?x.toFixed(places):'—';
const tail=(x: number)=>x>0&&x<.00001?x.toExponential(4):number(x,6);
function MoranContributionSigns({signs,incidence,select}: { signs: Record<string,number>[]; incidence: number[]; select: (slots: number[], event: React.MouseEvent<HTMLButtonElement, MouseEvent>) => void }){
  const [scope,set]=React.useState('both');
  const [filter,choose]=React.useState(31);
  const slots=React.useMemo(()=>{
    const mask=(scope==='to'?0:filter)|(scope==='from'?0:filter<<5);
    const ids: number[]=[];
    incidence.forEach((v,i)=>{if(mask&v)ids.push(i)});
    return ids;
  },[incidence,filter,scope]);
  const stats=['weight','moran','geary','gap'];
  const sum=(key: string)=>signs.reduce((n,row,i)=>n+((filter&(1<<i))?row[key]:0),0);
  const cells=(row: Record<string, number>)=>stats.map(key=><td key={key}>{number(row[key],key==='gap'?2:5)}</td>);
  return <details data-signs122>
    <summary style={{cursor:'pointer',color:'#046e72',fontWeight:600}}>Contributions by high and low neighbors</summary>
    <p>Each row describes directed links relative to the overall mean. This is a decomposition of global statistics, not a LISA significance test.</p>
    <div className="xp-row">
      {([[31,'All links'],[3,'Same side'],[12,'Opposite sides']] as const).map(([mask,label])=>
        <button type="button" key={mask} data-mask122={mask} aria-pressed={filter===mask} onClick={()=>choose(mask)}>{label}</button>)}
      <select value={scope} aria-label="Linked endpoints" onChange={e=>set(e.target.value)}>
        <option value="both">Both ends</option><option value="from">Origins</option><option value="to">Destinations</option>
      </select>
      <button type="button" data-count122={slots.length} disabled={!slots.length} onClick={e=>select(slots,e)}>Select {slots.length}</button>
    </div>
    <table aria-label="Contributions to global statistics">
      <thead><tr><th>From → To</th><th>Links</th><th>Σ weights</th><th>Moran’s I</th><th>Geary’s c</th><th>Mean |Δ|</th></tr></thead>
      <tbody>{signs.map((row,k)=><tr key={k} data-row122={JSON.stringify(row)}
        style={{background:filter&(1<<k)?'#e7f4f3':'transparent'}}>
        <td><label><input type="checkbox" data-pair122={k} checked={Boolean(filter&(1<<k))}
          onChange={()=>choose(filter^(1<<k))}/>{['High → High','Low → Low','High → Low','Low → High','At mean'][k]}</label></td>
        <td>{row.links}</td>{cells(row)}</tr>)}</tbody>
      <tfoot><tr data-sum122={JSON.stringify(stats.map(sum))} style={{fontWeight:650}}>
        <th>Contribution</th><td>{sum('links')}</td>{cells(Object.fromEntries(stats.map(k=>[k,sum(k)])))}
      </tr></tfoot>
    </table>
    <p>Totals keep the full-sample denominators. Select one or both ends of the checked links to highlight unique records.</p>
  </details>;
}

export function MoranInference({value,keys,select}: { value: MoranInferenceValue; keys: string[]; select: (slots: number[], event: React.MouseEvent<HTMLButtonElement, MouseEvent>) => void }){
  if(!value)return null;
  const {i,c,n,meanGap,expected,s0,s1,s2,b2,pairs}=value;
  return <div id="inference34">
    <style>{`
      #inference34{line-height:1.45;color:#304c62;font-size:12px}
      #inference34 table{width:100%;border-collapse:collapse;text-align:right;font:inherit;font-variant-numeric:tabular-nums}
      #inference34 th,#inference34 td{padding:6px 4px;border-bottom:1px solid #dfebef}
      #inference34 tr>:first-child{text-align:left}
      #inference34 thead{color:#61778b}
      #inference34 .mor-summary b{font-size:14px;color:#00665e}
      #inference34 .mor-moments{padding:10px 2px;display:flex;flex-wrap:wrap;gap:12px}
      #inference34 p{margin:9px 0}
      #inference34 h4{font-size:13px;margin:14px 0 0}
      #inference34 button{cursor:pointer;border:1px solid #bed5d9;border-radius:5px;padding:3px 7px;color:#00665e;background:#f1fcfa;font:inherit}
      #inference34 button:hover{background:#ddf7f0}
    `}</style>
    <div className="mor-summary">
      <span>Moran’s I <b data-observed={i}>{number(i)}</b></span>
      <span>E[I] <b data-expected={expected}>{number(expected)}</b></span>
      <span>Geary’s c <b data-geary={c}>{number(c)}</b></span>
      <span>Mean |Δ| <b data-gap={meanGap}>{number(meanGap,3)}</b></span>
    </div>
    <div className="mor-moments">{Object.entries({n,'S₀':s0,'S₁':s1,'S₂':s2,'b₂':b2}).map(([key,v])=>
      <span key={key}>{key} <b>{number(v,Number.isInteger(v)?0:4)}</b></span>)}</div>
    <table aria-label="Normal approximation">
      <thead><tr><th>Assumption</th><th>Var(I)</th><th>z</th><th>p (lower)</th><th>p (upper)</th><th>p (two tails)</th></tr></thead>
      <tbody>{[['normal','Normality'],['random','Randomization']].map(([key,label])=>{
        const model=value[key as "normal"|"random"];
        return <tr key={key} data-null-model={key}>
          <th>{label}</th>{model?<>
            <td>{number(model.variance,7)}</td><td data-z={model.z}>{number(model.z,4)}</td>
            <td>{tail(model.lower)}</td><td>{tail(model.upper)}</td><td data-p={model.twoSided}>{tail(model.twoSided)}</td>
          </>:<td colSpan={5}>No test · degenerate variance</td>}
        </tr>;
      })}</tbody>
    </table>
    <p>Both rows use a normal approximation. For an empirical pseudo p-value, choose Randomization… in the plot.</p>
    {value.signs&&<MoranContributionSigns signs={value.signs} incidence={value.incidence} select={select}/>}
    <h4>Neighbor pairs</h4>
    <table aria-label="Linked pairs">
      <thead><tr><th>Compare</th><th>Select both IDs</th><th>wᵢⱼ</th><th>zᵢ × zⱼ</th><th>|xᵢ − xⱼ|</th></tr></thead>
      <tbody>{pairs.map(({slots,product,weight,gap,values}: { slots: number[]; product: number; weight: number; gap: number; values: number[] },k: number)=>
        <tr key={k}>
          <th>{['Highest product','Lowest product','Largest gap'][k]}</th>
          <td><button type="button" data-pair={k} title={values.join(' → ')}
            onClick={e=>select(slots,e)}>{slots.map(s=>keys[s]).join(' → ')}</button></td>
          <td>{number(weight,4)}</td><td>{number(product,4)}</td><td>{number(gap,3)}</td>
        </tr>)}</tbody>
    </table>
    <p>Row-standardized binary neighbors. Products use sample z-scores. Gaps use the original units. Click a pair to locate its members in all linked views.</p>
  </div>;
}
