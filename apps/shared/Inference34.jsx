import React from 'react';

const number=(x,places=5)=>Number.isFinite(x)?x.toFixed(places):'—';
const tail=x=>x>0&&x<.00001?x.toExponential(4):number(x,6);
export function Inference34({value,keys,select}){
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
        const model=value[key];
        return <tr key={key} data-null-model={key}>
          <th>{label}</th>{model?<>
            <td>{number(model.variance,7)}</td><td data-z={model.z}>{number(model.z,4)}</td>
            <td>{tail(model.lower)}</td><td>{tail(model.upper)}</td><td data-p={model.twoSided}>{tail(model.twoSided)}</td>
          </>:<td colSpan={5}>No test · degenerate variance</td>}
        </tr>;
      })}</tbody>
    </table>
    <p>Both rows use a normal approximation. For an empirical pseudo p-value, choose Randomization… in the plot.</p>
    <h4>Neighbor pairs</h4>
    <table aria-label="Linked pairs">
      <thead><tr><th>Compare</th><th>Select both IDs</th><th>wᵢⱼ</th><th>zᵢ × zⱼ</th><th>|xᵢ − xⱼ|</th></tr></thead>
      <tbody>{pairs.map(({slots,product,weight,gap,values},k)=>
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
