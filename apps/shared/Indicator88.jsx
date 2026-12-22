import React,{useMemo,useState} from 'react';

export function groups(result,columns){
  const quantiles=result.kind.startsWith('quantile');
  const fields=quantiles?result.extra.slice(1).map(x=>x.field):result.fields;
  const indicators=quantiles?result.extra.slice(1).map(x=>x.values):fields.map(f=>columns[f]);
  // Code 1 always denotes an eligible focal location, code 2 the
  // neighboring indicator or a partial match. Preserve missing rows.
  const binary=result.local.map((value,i)=>{
    if(value==null)return -2;
    if(result.noColocation)return indicators[0][i]===1?1:indicators[1][i]===1?2:0;
    if(indicators.every(v=>v[i]===1))return 1;
    return indicators.some(v=>v[i]===1)?2:0;
  });
  const labels=fields.length===1?['0','1']:result.noColocation?
    ['Neither',fields[0]+' · Focal',fields[1]+' · Neighbor']:
    ['All zero','All one','Mismatch'];
  const legend=labels.map((label,i)=>({label,i,color:['#d9e3eb','#3968a8','#cb8733'][i],n:0}));
  const missing={label:'Undefined',i:-2,color:'#efe7d0',n:0};
  for(const id of binary)(legend[id]||missing).n++;
  if(missing.n)legend.push(missing);
  const title=fields.length===1?'Unique Values · '+fields[0]:
    fields.join(result.noColocation?' → ':' ∩ ');
  return {title,binary,legends:{binary:legend}};
}

export function focalFields88(outputs,result,columns){
  const {binary}=groups(result,columns);
  // The first three join outputs are JC, NN and PP_VAL. Quantile
  // indicators remain defined over the whole source table.
  return outputs.map((o,i)=>i>2?o:{...o,values:o.values.map((v,j)=>binary[j]===1?v:null)});
}

export function Indicator88({Panel,columns,request,execute,disabled,...props}){
  const {selected,result,keys,geo,onSelect}=props;
  const map=useMemo(()=>groups(result,columns),[result.local,columns]);
  const [profile,focus]=useState(null);
  const i=selected.length===1?selected[0]:null;
  const enabled=i!=null&&map.binary[i]===1;
  const target=result.noColocation?2:1;
  function inspect(){
    execute(async()=>{
      const {neighbors}=await request('lisaSelect',{cores:[i]});
      const valid=neighbors.filter(j=>map.binary[j]!==-2);
      const hits=valid.filter(j=>map.binary[j]===target);
      if(hits.length!==result.local[i]||valid.length!==result.extra[0].values[i])
        throw Error('The neighbor structure changed. Rerun the local join count.');
      focus({slot:i,valid,hits});
    });
  }
  const overlay=profile&&<g pointerEvents="none">
    {profile.valid.map(j=><path key={j} data-join88={j} data-hit={map.binary[j]===target}
      d={'M'+geo.centers[profile.slot]+'L'+geo.centers[j]} stroke={map.binary[j]===target?'#963947':'#445565'}
      strokeWidth={1.2}/>)}
    <circle cx={geo.centers[profile.slot][0]} cy={geo.centers[profile.slot][1]} r={3} fill="#a51331" stroke="white"/>
  </g>;
  return <section className="join88">
    <style>{css}</style>
    <Panel {...props} type="binary" view={map} caption={map.title} overlay={overlay}/>
    <fieldset className="xp-row" disabled={disabled}>
      <button id="inspect88" disabled={!enabled} onClick={inspect}>Show Neighbors</button>
      {profile?<>
        <span data-id88={keys[profile.slot]}>{keys[profile.slot]} · JC {profile.hits.length} / NN {profile.valid.length}
          {' · '}p = {result.p[profile.slot]??'—'}</span>
        <button id="neighbors88" disabled={!profile.valid.length} onClick={()=>onSelect(profile.valid,'replace')}>Neighbors</button>
        <button id="joins88" disabled={!profile.hits.length} onClick={()=>onSelect([profile.slot,...profile.hits],'replace')}>Core + joins</button>
        <button onClick={()=>focus(null)}>Clear links</button>
      </>:<small>{enabled?'Inspect this location’s joins.':'Select a single focal location to see its neighbors.'}</small>}
    </fieldset>
  </section>
}
const css=`
.lisa-root .join88{display:flex;flex:1;flex-direction:column;min-width:250px}
.lisa-root .join88 fieldset{border:0;padding:6px;margin:0}
.lisa-root .join88 small{line-height:1.3}
`;
