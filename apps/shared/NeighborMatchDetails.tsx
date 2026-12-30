import {errorMessage} from './errorMessage.ts';
import type {LegacyRecord, SelectSlots, RunModel} from './types.ts';
import {usePlotText} from './locale.tsx';
import {MapWindow} from './MapWindow.tsx';
import React,{useEffect,useState} from 'react';
import {useSeed} from './useSeed.ts';
import {randomSeed128} from './randomization.ts';

type NeighborMatchDetailsGeo = LegacyRecord & {
  centers: (number[] | null)[];
};

type NeighborMatchDetailsDetail = LegacyRecord & {
  rows: MatchRow[];
  boundaryTies: number[];
  slot: number;
  spatial: number;
  attribute: number;
  units: string;
  candidates: string;
  k: string;
};

type MatchRow = LegacyRecord & {
  slot: number;
  ranks: [number, number];
  geographic: number;
  squared: number;
  attributeDistance: number;
  overallRanks: number[];
};

type NeighborMatchDetailsSaved = LegacyRecord & {
  matchPermutations: number;
};

type NeighborMatchDetailsSites = Record<string, number[]>;

type NeighborMatchDetailsGeary = LegacyRecord & {
  local: number[];
  permutations: number;
  seed: number;
  ranges: number;
};

type NeighborMatchDetailsView = LegacyRecord & {
  cores: number[];
  cutoff?: number;
  omitted?: number;
  floor?: number;
  title: string;
};

type NeighborMatchDetailsRow = NeighborMatchDetailsDetail & {
  geary: number;
};


const format=(x: number)=>Number.isFinite(x)?Number(x.toPrecision(6)).toString():'—';
const groups={all:'Matches',both:'Both',only:'Match only',reference:'Reference only'};
const colors={spatial:'#276f98',attribute:'#793d91',both:'#c33828'};
const linkType=([s,a]: [number, number])=>s&&a?'both':s?'spatial':'attribute';

function Links({geo,detail,hover}: { geo: NeighborMatchDetailsGeo; detail: NeighborMatchDetailsDetail; hover: number | null }){
  const [x1,y1]=geo.centers[detail.slot]!;
  return <g pointerEvents="none">
    {detail.rows.map(({slot,ranks}: { slot: number; ranks: [number, number] })=>{
      const type=linkType(ranks),[x2,y2]=geo.centers[slot]!,hot=slot===hover;
      return <g key={slot} stroke={colors[type]} opacity={hover==null||hot?1:.25}>
        <line data-link84={type} {...{x1,y1,x2,y2}} strokeWidth={hot?3:1.5}/>
        <circle cx={x2} cy={y2} r={hot?4:2} fill="white"/>
      </g>;
    })}
    <circle cx={x1} cy={y1} fill="#173751" stroke="white" r="3"/>
  </g>
}

function Distances({detail,keys,score,onSelect,hover,back,batch,jump,busy}: {
  detail: NeighborMatchDetailsDetail;
  keys: string[];
  score: number | undefined;
  onSelect: SelectSlots;
  hover: (v: number | null) => void;
  back: () => void;
  batch: number[];
  jump: (slot: number | null) => Promise<void>;
  busy: boolean;
}){
  const t=usePlotText();
  const [sort,orderBy]=useState<number | null>(null);
  const rows=sort===null?detail.rows:detail.rows.slice().sort((a: MatchRow,b: MatchRow)=>a.overallRanks[sort]-b.overallRanks[sort]);
  return <div className="nm-details84" onPointerLeave={()=>hover(null)}>
    <header><label>{t('Site')} <select aria-label={t('Inspect site')} disabled={busy} value={detail.slot} onChange={e=>jump(+e.target.value)}>
      {batch.map(i=><option key={i} value={i}>{keys[i]}</option>)}
    </select></label>
      {score!=null&&<span data-geary84={score}>{t('Local Geary')} <b>{format(score)}</b></span>}
      <button onClick={back} disabled={busy}>{t('Back to maps')}</button></header>
    <p>{t('Mean squared attribute distance')}</p>
    <div className="nm-values84">
      <span>{t('Geographic neighbors')} <b>{format(detail.spatial)}</b></span>
      <span>{t('Attribute neighbors')} <b>{format(detail.attribute)}</b></span>
    </div>
    <table>
      <thead><tr><th>ID</th>{['Geographic','Attribute'].map((label,i)=>
        <th key={i} aria-sort={sort===i?'ascending':'none'}><button title={t('Sort by '+label.toLowerCase()+' rank')}
          onClick={()=>orderBy(sort===i?null:i)}>{t(i?'Attr.':'Geo')} {sort===i?'↑':'↕'}</button></th>)}
        <th title={t('Geographic distance')}>{t(detail.units)}</th><th title={t(score==null?'Attribute distance':'Squared standardized attribute distance')}>{score==null?t('Distance'):'Σ(Δz)²'}</th></tr></thead>
      <tbody>{rows.map(({slot,ranks,overallRanks,geographic,squared,attributeDistance}: { slot: number; ranks: [number, number]; overallRanks: number[]; geographic: number; squared: number; attributeDistance: number })=>
        <tr key={slot} data-slot84={slot} data-dist84={geographic} data-squared84={squared} onPointerEnter={()=>hover(slot)}>
          <td><button style={{color:colors[linkType(ranks)]}} onFocus={()=>hover(slot)} onBlur={()=>hover(null)}
            onClick={()=>onSelect([detail.slot,slot],'replace')}>{keys[slot]}</button></td>
          {overallRanks.map((rank,i)=><td key={i} data-member={!!ranks[i]} style={{fontWeight:ranks[i]?700:400,color:ranks[i]?'#134669':'#687684'}}>{rank}</td>)}<td>{format(geographic)}</td><td>{format(score==null?attributeDistance:squared)}</td>
        </tr>)}</tbody>
    </table>
    <small>{t('Ranks among {n} other sites. Bold marks the first {k}. Click an ID to select the pair.').replace('{n}',detail.candidates).replace('{k}',detail.k)}
      {score!=null&&' '+t('Local Geary divides the geographic group’s mean by the number of variables.')}</small>
    {detail.boundaryTies.some(Boolean)&&<p>{t('Equal distances across rank {k} in {metrics}. Source order breaks ties.')
      .replace('{k}',detail.k).replace('{metrics}',['geography','attributes'].filter((_,i)=>detail.boundaryTies[i]).map(t).join(t(' and ')))}</p>}
  </div>
}

export function NeighborMatchDetails({isGeary,saved,sites,geary,setGeary:set,view,adjust,correct,MapPanel,config,run,cutoff,busy,wait,warn,fields,transform,distance,...props}: {
  isGeary: boolean;
  saved: NeighborMatchDetailsSaved;
  sites: NeighborMatchDetailsSites;
  geary: NeighborMatchDetailsGeary|null;
  setGeary: (value: LegacyRecord | null) => void;
  view: NeighborMatchDetailsView | null;
  adjust: boolean;
  correct: (enabled: boolean) => void;
  MapPanel: typeof import('./NeighborMatch.tsx').MatchMap;
  config: LegacyRecord;
  run: RunModel;
  cutoff: string;
  busy: boolean;
  wait: (enabled: boolean) => void;
  warn: (message: string) => void;
  fields: string[];
  transform: string;
  distance: string;
} & Omit<React.ComponentProps<typeof import('./NeighborMatch.tsx').MatchMap>, 'network'|'geary'|'view'>){
  const t=usePlotText();
  const [perms,change]=useState(geary?.permutations||saved?.matchPermutations||999);
  const {fixed,seed,setSeed:seedTo,ranges,setRanges,fix}=useSeed();
  useEffect(()=>{
    const config=geary??saved;
    if(config){fix(true);seedTo(String(config.seed));setRanges(String(config.ranges))}
  },[]);
  const [batch,remember]=useState<number[]>([]);
  const [detail,inspect]=useState<NeighborMatchDetailsDetail | null>(null),[hover,focus]=useState<number | null>(null);
  const {geo,data,selected,result,onSelect}=props;
  const eligible=fields.length>=2&&distance==='euclidean'&&transform==='standardize';
  function clear(){set(null);inspect(null);focus(null);warn('')}
  async function query(slot: number | null){
    wait(true);warn('');
    try{
      if(slot==null){
        const params={fields,kind:'gearyMulti',knn:config,alpha:.01,permutations:perms,seed:fixed?+seed:randomSeed128(),ranges:+ranges};
        const value=await run({model:'weights22',options:{action:'lisa',name:'',params}});
        set(value);
      }else{
        const params={fields,distance,transform,geographic:config,inspect:slot};
        const row=await run({model:'weights22',options:{action:'neighborMatch',params}}) as NeighborMatchDetailsRow;
        if(geary&&Math.abs(geary.local[slot]-row.geary)>1e-8*Math.max(1,row.geary))throw Error(t('Check the variable and weight settings.'));
        if(!detail)remember(active);
        inspect(row);focus(null);onSelect([slot],'replace');
      }
    }catch(e){warn(errorMessage(e))}finally{wait(false)}
  }
  const active=selected.length?Array.from(selected):sites.all;
  const validCut=cutoff!==''&&+cutoff>=0&&+cutoff<=1;
  return <>
    <style>{style}</style>
    {isGeary&&<fieldset className="xp-row" disabled={busy}>
      <label>{t('Permutations')}<select id="perms84" value={perms} onChange={e=>{change(+e.target.value);clear()}}>
        {[999,9999,99999].map(n=><option key={n}>{n}</option>)}
      </select></label>
      <label>{t('Seed')}<input className="nm-seed" type="number" min="0" max={Number.MAX_SAFE_INTEGER} disabled={!fixed} value={seed}
        onChange={e=>{seedTo(e.target.value);clear()}}/></label>
      <label><input type="checkbox" id="bound84" checked={adjust} onChange={e=>correct(e.target.checked)}/> Bonferroni · α = 0.01</label>
      <button id="geary84" className="nm-primary" disabled={!eligible||!seed||+seed<0||!Number.isSafeInteger(+seed)} onClick={()=>query(null)}>
        {t(busy?'Computing…':'Multivariate Local Geary')}
      </button>
      {!eligible&&<span>{t('Use Euclidean, Standardize (Z) and at least two fields.')}</span>}
    </fieldset>}
    {view&&<>
      <div className="xp-row">
        {Object.entries(groups).map(([key,title])=><button key={key} data-group84={key==='reference'&&isGeary?'geary':key} data-size={sites[key].length}
          disabled={!validCut||!sites[key].length||busy} onClick={()=>{inspect(null);focus(null);onSelect(sites[key],'replace')}}>
          {t(key==='reference'&&isGeary?'Geary only':title)} · {sites[key].length}</button>)}
        {!validCut&&<span role="alert">{t('Choose a match probability from 0 to 1.')}</span>}
        {isGeary?<small data-cut84={view.cutoff}>Geary p ≤ {format(view.cutoff!)} · {view.cores.length} {t('cores')} · {t('Seed')} {geary!.seed} · {geary!.ranges} {t('CPU ranges')}</small>:
          <small>{view.cores.length} {t('reference rows')}{view.omitted?' · '+view.omitted+' '+t('missing values excluded'):''}</small>}
        {view.floor!>view.cutoff!&&<span role="status">{t('Increase permutations to resolve this threshold.')}</span>}
      </div>
    </>}
    <div className="nm-work">
      {view&&<MapWindow role="reference" track={[geo,result,view,geary,t]} model={{renderer:'neighbor',
        network:isGeary?'geary':'reference',title:view.title==='Reference selection'?t(view.title):view.title,keys:data.keys,geo,result,view,geary}}/>}
      {detail?<>
        <MapPanel {...props} network="matches" overlay={<Links {...{geo,detail,hover}}/>}/>
        <Distances batch={batch} jump={query} busy={busy} detail={detail} keys={data.keys} score={geary?.local[detail.slot]} onSelect={onSelect} hover={focus}
          back={()=>{inspect(null);focus(null)}}/>
      </>:<>
        <MapPanel {...props} network="matches"/>
      </>}
    </div>
    {!detail&&active.length>0&&<div className="xp-row nm-inspect">
      <span>{t('Inspect distances')}</span>
      {active.map((slot: number)=><button disabled={busy} data-inspect84={slot} key={slot}
          onClick={()=>query(slot)}>{data.keys[slot]}</button>)}
    </div>}
  </>
}
const style=`
.nm-root input[type=checkbox]{width:auto;accent-color:#067675}
.nm-details84{flex:1;min-width:340px;max-width:56%;padding:10px 14px;overflow:auto;font-size:12px;font-variant-numeric:tabular-nums}
.nm-details84 header,.nm-values84{display:flex;align-items:center;gap:8px;justify-content:space-between}
.nm-details84 p{margin:6px 0}
.nm-details84 table{width:100%;border-collapse:collapse;text-align:right;font:inherit}
.nm-details84 th,.nm-details84 td{padding:4px;border-bottom:1px solid #dce4ed}
.nm-details84 th:first-child,.nm-details84 td:first-child{text-align:left}
.nm-details84 th button,.nm-details84 td button{font:inherit;border:0;background:transparent;padding:0;cursor:pointer}
.nm-details84 th button{font-weight:600;min-height:22px}
.nm-details84 td button{min-height:18px}
.nm-details84 tr:hover{background:#f4f8fa}
.nm-values84{background:#edf4f7;padding:8px;border-radius:6px}
.nm-values84 b{display:block;color:#115462;font-size:15px}
.nm-root .nm-side small{padding:7px 14px;font-size:11px}
`;
