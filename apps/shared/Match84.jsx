import React,{useMemo,useState} from 'react';
import {useSeed128} from './Preferences128.jsx';
import {randomSeed128} from './preferences128.mjs';
import {screen} from './lisa26.mjs';

const format=x=>Number.isFinite(x)?Number(x.toPrecision(6)).toString():'—';
const groups={all:'Matches',both:'Both',only:'Match only',geary:'Geary only'};
const colors={spatial:'#276f98',attribute:'#793d91',both:'#c33828'};
const linkType=([s,a])=>s&&a?'both':s?'spatial':'attribute';

function Links({geo,detail,hover}){
  const [x1,y1]=geo.centers[detail.slot];
  return <g pointerEvents="none">
    {detail.rows.map(({slot,ranks})=>{
      const type=linkType(ranks),[x2,y2]=geo.centers[slot],hot=slot===hover;
      return <g key={slot} stroke={colors[type]} opacity={hover==null||hot?1:.25}>
        <line data-link84={type} {...{x1,y1,x2,y2}} strokeWidth={hot?3:1.5}/>
        <circle cx={x2} cy={y2} r={hot?4:2} fill="white"/>
      </g>;
    })}
    <circle cx={x1} cy={y1} fill="#173751" stroke="white" r="3"/>
  </g>
}

function Distances({detail,keys,score,onSelect,hover,back}){
  return <div className="nm-details84" onPointerLeave={()=>hover(null)}>
    <header><b>{keys[detail.slot]}</b><button onClick={back}>Back to comparison</button></header>
    <p>Mean squared attribute distance</p>
    <div className="nm-values84">
      <span>Geographic neighbors <b>{format(detail.spatial)}</b></span>
      <span>Attribute neighbors <b>{format(detail.attribute)}</b></span>
    </div>
    <p>Local Geary divides the geographic group’s mean by the number of variables.</p>
    <p data-geary84={score}>Local Geary <b>{format(score)}</b></p>
    <table>
      <thead><tr><th>ID</th><th title="Geographic rank">Geo</th><th title="Attribute rank">Attr.</th>
        <th title="Geographic distance">{detail.units}</th><th title="Squared standardized attribute distance">Σ(Δz)²</th></tr></thead>
      <tbody>{detail.rows.map(({slot,ranks,geographic,squared})=>
        <tr key={slot} data-slot84={slot} data-dist84={geographic} data-squared84={squared} onPointerEnter={()=>hover(slot)}>
          <td><button style={{color:colors[linkType(ranks)]}} onFocus={()=>hover(slot)} onBlur={()=>hover(null)}
            onClick={()=>onSelect([detail.slot,slot],'replace')}>{keys[slot]}</button></td>
          <td>{ranks[0]??'—'}</td><td>{ranks[1]??'—'}</td><td>{format(geographic)}</td><td>{format(squared)}</td>
        </tr>)}</tbody>
    </table>
    <small>Ranks are within each neighbor set. Click an ID to select the pair.</small>
  </div>
}

export function Match84({MapPanel,config,run,cutoff,busy,wait,warn,fields,transform,distance,...props}){
  const [perms,change]=useState(999);
  const {fixed,seed,setSeed:seedTo,ranges}=useSeed128();
  const [geary,set]=useState(null),[adjust,correct]=useState(false);
  const [detail,inspect]=useState(null),[hover,focus]=useState(null);
  const {geo,data,selected,result,onSelect}=props;
  const eligible=fields.length>=2&&distance==='euclidean'&&transform==='standardize';
  const view=useMemo(()=>geary&&screen(geary,adjust?geary.inference.bonferroni:.01),[geary,adjust]);
  const sites=useMemo(()=>{
    const all=result.p.flatMap((p,i)=>p!=null&&p<=+cutoff?[i]:[]);
    if(!view)return {all};
    const matched=new Set(all);
    return {all,both:all.filter(i=>view.cluster[i]>0),only:all.filter(i=>view.cluster[i]===0),
      geary:view.cores.filter(i=>!matched.has(i))};
  },[view,result,cutoff]);
  function clear(){set(null);inspect(null);focus(null);warn('')}
  async function query(slot){
    wait(true);warn('');
    try{
      if(slot==null){
        const params={fields,kind:'gearyMulti',knn:config,alpha:.01,permutations:perms,seed:fixed?+seed:randomSeed128(),ranges:+ranges};
        const value=await run({model:'weights22',options:{action:'lisa',name:'',params}});
        set(value);
      }else{
        const params={fields,distance,transform,geographic:config,inspect:slot};
        const row=await run({model:'weights22',options:{action:'neighborMatch',params}});
        if(Math.abs(geary.local[slot]-row.geary)>1e-8*Math.max(1,row.geary))throw Error('Check the variable and weight settings.');
        inspect(row);focus(null);onSelect([slot],'replace');
      }
    }catch(e){warn(e.message)}finally{wait(false)}
  }
  const active=selected.length?Array.from(selected):sites.all;
  const validCut=cutoff!==''&&+cutoff>0&&+cutoff<=1;
  return <>
    <style>{style}</style>
    <fieldset className="xp-row" disabled={busy}>
      <label>Permutations<select id="perms84" value={perms} onChange={e=>{change(+e.target.value);clear()}}>
        {[999,9999,99999].map(n=><option key={n}>{n}</option>)}
      </select></label>
      <label>Seed<input type="number" min="0" max={Number.MAX_SAFE_INTEGER} disabled={!fixed} value={seed}
        onChange={e=>{seedTo(e.target.value);clear()}}/></label>
      <label><input type="checkbox" id="bound84" checked={adjust} onChange={e=>correct(e.target.checked)}/> Bonferroni · α = 0.01</label>
      <button id="geary84" className="nm-primary" disabled={!eligible||!seed||+seed<0||!Number.isSafeInteger(+seed)} onClick={()=>query(null)}>
        {busy?'Computing…':'Multivariate Local Geary'}
      </button>
      {!eligible&&<span>Use Euclidean, Standardize (Z) and at least two fields.</span>}
    </fieldset>
    {view&&<>
      <div className="xp-row">
        {Object.entries(groups).map(([key,title])=><button key={key} data-group84={key} data-size={sites[key].length}
          disabled={!validCut||!sites[key].length||busy} onClick={()=>{inspect(null);focus(null);onSelect(sites[key],'replace')}}>
          {title} · {sites[key].length}</button>)}
        {!validCut&&<span role="alert">Choose a positive match probability up to 1.</span>}
        <small data-cut84={view.cutoff}>Geary p ≤ {format(view.cutoff)} · {view.cores.length} cores · Seed {geary.seed} · {geary.ranges} CPU ranges</small>
        {view.floor>view.cutoff&&<span role="status">Increase permutations to resolve this threshold.</span>}
      </div>
    </>}
    <div className="nm-work">
      {detail?<>
        <MapPanel {...props} network="matches" overlay={<Links {...{geo,detail,hover}}/>}/>
        <Distances detail={detail} keys={data.keys} score={geary.local[detail.slot]} onSelect={onSelect} hover={focus}
          back={()=>{inspect(null);focus(null)}}/>
      </>:<>
        <MapPanel {...props} network="matches"/>
        {view&&<MapPanel {...props} network="geary" geary={geary} view={view}/>}
      </>}
    </div>
    {view&&!detail&&<div className="xp-row">
      <span>Inspect distances</span>
      {active.slice(0,12).map(slot=><button disabled={busy} data-inspect84={slot} key={slot}
          onClick={()=>query(slot)}>{data.keys[slot]}</button>)}
      {active.length>12&&<small>Showing the first 12. Brush fewer sites to focus.</small>}
    </div>}
  </>
}
const style=`
.nm-root input[type=checkbox]{width:auto;accent-color:#067675}
.nm-details84{flex:1;min-width:340px;max-width:56%;padding:10px 14px;overflow:auto;font-size:12px;font-variant-numeric:tabular-nums}
.nm-details84 header,.nm-values84{display:flex;align-items:center;gap:8px;justify-content:space-between}
.nm-details84 table{width:100%;border-collapse:collapse;text-align:right;font:inherit}
.nm-details84 th,.nm-details84 td{padding:4px;border-bottom:1px solid #dce4ed}
.nm-details84 th:first-child,.nm-details84 td:first-child{text-align:left}
.nm-details84 td button{font:inherit;border:0;background:transparent;padding:0;cursor:pointer}
.nm-details84 tr:hover{background:#f4f8fa}
.nm-values84{background:#edf4f7;padding:8px;border-radius:6px}
.nm-values84 b{display:block;color:#115462;font-size:15px}
.nm-root .nm-side small{padding:7px 14px;font-size:11px}
`;
