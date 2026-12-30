import {usePlotText} from './locale.tsx';
import React from 'react';

type CalculationSummaryProfile = {
  groups: [number, number[]][];
  stats: Record<string, number|null> & {n: number};
  missing: number[];
  part: string|null;
  low: number[];
  high: number[];
  emptyDate: boolean;
};


const number=(v: number|null)=>v==null?'—':v.toLocaleString('en-US',{maximumSignificantDigits:6});
const months=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];

function label(part: string,value: number,t: (text: string) => string){
  if(part==='Month')return value+' · '+t(months[value-1]);
  if(part==='Hour')return String(value).padStart(2,'0')+':00';
  return String(value);
}

export function CalculationSummary({profile,active,ready,select}: {
  profile: CalculationSummaryProfile;
  active: Set<number>;
  ready: boolean;
  select: (slots: number[]) => void;
}) {
  const t=usePlotText();
  const {part,stats,missing,groups,low,high,emptyDate}=profile;
  const peak=groups.reduce((max: number,[,rows])=>Math.max(max,rows.length),0);
  function pick(id: string | number,text: string,slots: number[]){
    const selected=slots.reduce((s,k)=>s+(active.has(k)?1:0),0);
    const complete=selected===slots.length;
    const share=peak&&typeof id==='number'?100*slots.length/peak:0;
    return <button type="button" key={id} data-part96={id} data-n={slots.length} data-selected={selected}
      aria-pressed={selected?(complete?true:'mixed'):false} disabled={!ready}
      title={t('Select')+' '+number(slots.length)+' · '+number(selected)+' '+t('selected')}
      onClick={()=>select(slots)}
      style={{display:'flex',alignItems:'center',justifyContent:'space-between',gap:6,height:'auto',padding:'5px 8px',fontSize:11,fontVariantNumeric:'tabular-nums',textAlign:'left',
        borderColor:selected?'#d56724':'#c4d5df',backgroundColor:selected?'#ffeddd':'transparent',
        color:selected?'#8f3506':'inherit',backgroundImage:share&&!selected?
          'linear-gradient(to right,#139b882b '+share+'%,transparent '+share+'%)':undefined}}>
      <span>{text}</span><b>{selected&&!complete?number(selected)+' / ':''}{number(slots.length)}</b>
    </button>;
  }
  return <div id="calculation96" aria-label={t('Full column summary')} data-part={part}
    style={{margin:'2px 10px 8px',color:'inherit',fontSize:11}}>
    <div className="tool-summary" data-n={stats.n} data-missing={missing.length}>
      <strong>{t(part||'Full column')}</strong> {number(stats.n)} {t('valid')}
      {missing.length>0&&pick('missing',t('Missing'),missing)}
      {!part&&Object.entries({mean:'Mean',sd:'Sample SD',mad:'Mean abs. deviation'}).map(([key,text])=>
        <span key={key}>{t(text)} <b data-stat96={key} data-value={stats[key]}>{number(stats[key])}</b></span>)}
    </div>
    {emptyDate&&<p role="status" style={{paddingLeft:0}}>{t('No dates recognized. Check the variable and input format.')}</p>}
    {stats.n>0&&<div style={{marginTop:7,display:'grid',gap:4,maxHeight:153,overflowY:'auto',
      gridTemplateColumns:part?'repeat(auto-fit,minmax(100px,1fr))':'repeat(auto-fit,minmax(140px,1fr))'}}>
      {part?groups.map(([v,rows]: [number, number[]])=>pick(v,label(part,v,t),rows)):
        [pick('low',t('Min')+' '+number(stats.min)+' ·',low),pick('high',t('Max')+' '+number(stats.max)+' ·',high)]}
    </div>}
  </div>;
}
