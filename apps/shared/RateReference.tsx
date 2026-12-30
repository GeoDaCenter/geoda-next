import type {LegacyRecord, SelectSlots, SelectionMode} from './types.ts';
import React from 'react';
import {MapWindow} from './MapWindow.tsx';
import {usePlotText} from './locale.tsx';
import methods from './category-labels.json';

type RateReferenceResult = LegacyRecord & {
  groups: {label: string; slots: number[]}[];
  map: LegacyRecord & {legend: (LegacyRecord & {color: string})[]};
  values: number[];
};

export type RateReferenceRaw = LegacyRecord & {
  values: number[];
};


export const rateReferenceStyle=`
.atool .rate-pane{display:grid;grid-template-columns:clamp(174px,27%,260px) minmax(0,1fr);gap:10px;align-items:start}
.atool .rate-pane .aplot{min-width:0;margin:0;padding:6px}
.atool .rate-pane svg{height:clamp(245px,54vh,620px);max-height:none}
.atool .rate-pane>.abar{display:grid;gap:3px;grid-template-columns:minmax(0,1fr)}
.atool .rate-pane>.abar button{display:flex;align-items:center;gap:4px;font-size:11px;text-align:left}
.atool .rate-pane>.abar span{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.atool .rate-pane>.bands64{min-width:0}
.atool dialog.rate-save{border:1px solid #b4cbd7;background:white;color:#17354d;padding:18px;width:min(410px,95vw);border-radius:10px;box-shadow:0 12px 48px #1235}
.atool dialog.rate-save::backdrop{background:#0f273949}
.atool dialog.rate-save>label{margin:14px 0 0}
.atool dialog.rate-save .abar:last-child{margin-top:18px}
.atool .rate-save [data-save-rates]{background:#08756d;color:white}
.atool .rate-save .abar{margin:6px 0 0}
.atool .rate-host{container-type:inline-size}
@container (max-width:520px){
  .atool .rate-pane{grid-template-columns:minmax(0,1fr)}
  .atool .rate-pane>.aplot{grid-row:1}
  .atool .rate-pane svg{height:clamp(220px,41vh,480px)}
}
.atool .pair64{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(210px,100%),1fr));gap:12px}
.atool .pair64>section{min-width:0}
.atool .pair64 .aplot{padding:7px;margin:6px 0}
.atool .pair64 h3{font:600 13px/1.4 system-ui;margin:0}
.atool .pair64 small{font-size:11px;letter-spacing:0}
.atool .bands64{display:grid;gap:3px}
.atool .bands64 button{display:grid;align-items:center;gap:6px;grid-template-columns:12px 1fr auto;font-size:11px;padding:3px 5px;text-align:left;min-height:25px}
.atool .bands64 span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.atool .bands64 i{width:12px;height:12px;border-radius:2px;box-shadow:inset 0 0 0 1px #0001}
.atool .bands64 em{font-style:normal;font-weight:650;color:#a04418}
.atool .match64{background:#fff;border:1px solid #d4e3ea;border-radius:8px;padding:7px 10px;display:flex;align-items:center;gap:6px;flex-wrap:wrap;margin-bottom:8px}
.atool .match64 small{font-weight:500;letter-spacing:0;margin-right:auto}
`;
export function RateReferenceBand({result,selected,onSelect,mode,label}: {
  result: RateReferenceResult;
  selected: Set<number>;
  onSelect: SelectSlots;
  mode: SelectionMode;
  label: (text: string) => string;
}){
  const t=usePlotText();
  return <div className="bands64">
    {result.groups.map(({slots,label:text}: { slots: number[]; label: string },i: number)=>{
      const count=slots.reduce((n,j)=>n+Number(selected.has(j)),0);
      return <button type="button" data-band64={i} key={i} disabled={!slots.length}
        data-count={slots.length} data-n={count} aria-pressed={count>0&&count===slots.length}
        title={text+' · '+count+' '+t('selected')} onClick={e=>onSelect(slots,mode(e))}>
        <i style={{background:result.map.legend[i].color}}/>
        <span>{label(text)}</span>
        <span>{count>0&&<em>{count} / </em>}{slots.length}</span>
      </button>
    })}
  </div>
}

// Both windows share the layer selection. Only geometry, identifiers and
// the reference result cross the renderer boundary.
export function ReferenceRate({title,raw,children,spatial=false,method="rate"}: {
  title: string;
  raw: RateReferenceRaw;
  children: React.ReactElement<{data:LegacyRecord; fields:string[]}>;
  spatial?: boolean;
  method?: string;
}){
  const {data,fields}=children.props;
  return <MapWindow role="referenceRate" track={[title,raw,data.geometry,method]}
    model={{renderer:'rate',method,keys:data.keys,geometry:data.geometry,fields,title,result:raw,spatial}}/>;
}
export function rateReferenceHeading(classification: string,t: (text: string) => string){
  return classification?.startsWith('custom:')?classification.slice(7):t(methods[classification as keyof typeof methods]||'Quantile (legacy)');
}
export function RateReference({raw,kind,classification,result,selected,onSelect,mode,children,label}: {
  raw: RateReferenceRaw;
  kind: string;
  classification: string;
  result: RateReferenceResult;
  selected: Set<number>;
  onSelect: SelectSlots;
  mode: SelectionMode;
  children: React.ComponentProps<typeof ReferenceRate>['children'];
  label: (text: string) => string;
}){
  const risk=kind==='risk';
  const ordered=React.useMemo(()=>risk?[]:result.values.slice().sort((a: number,b: number)=>a-b),[result,risk]);
  const cut=risk?1:ordered[Math.floor((ordered.length-1)/2)]/2+ordered[Math.floor(ordered.length/2)]/2;
  const slots=result.values.flatMap((v: number,i: number)=>v>cut&&(risk||raw.values[i]===0)?[i]:[]);
  const t=usePlotText(),heading=rateReferenceHeading(classification,t);
  const comparison=classification?.startsWith('custom:')?'Shared breaks · EB median':'Independent breaks · EB median';
  return <div data-pair64="">
    <div className="match64">
      <small>{risk?t('SMR / LQ = observed / expected'):t(comparison)+' '+Number(cut.toPrecision(6))}</small>
      <button type="button" data-match64="" disabled={!slots.length} data-count={slots.length} data-cut={cut}
        onClick={e=>onSelect?.(slots,mode(e))}>
        {t(risk?'Above reference':'Zero events above EB median')} · {slots.length}
      </button>
    </div>
    <div className="pair64">
      <ReferenceRate title={t('Raw Rate')+' · '+heading} raw={raw}>{children}</ReferenceRate>
      <section data-side64="1">
        <h3>{t(risk?'Excess Risk':'Empirical Bayes')} <small>· {risk?t('Relative risk'):heading}</small></h3>
        <div className="rate-pane">
          <RateReferenceBand {...{result,selected,onSelect,mode,label}}/>
          {children}
        </div>
      </section>
    </div>
  </div>
}
