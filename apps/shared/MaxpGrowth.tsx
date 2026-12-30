import type {LegacyRecord, SelectSlots} from './types.ts';
import {usePlotText} from './locale.tsx';
import React,{useState} from 'react';

type MaxpGrowthSettings = {
  growth?: boolean;
  serial?: boolean;
};

type MaxpGrowthResult = {
  growth: {finalists: MaxpGrowthRowItem[]; counts: number[]; best: number; serial: number; bound: number};
  groups: {slots: number[]}[];
};

type MaxpGrowthRowItem = {
  seed: number;
  searchSeed: number;
  initialSS: number;
  withinSS: number;
  final: number[];
  initial: number[];
};


export function MaxpGrowthControls({settings,change,search}: { settings: MaxpGrowthSettings; change: (value: LegacyRecord) => void; search: string }){
  const t=usePlotText();
  return <section>
    <label><input type="checkbox" data-inspect-growth="" style={{width:'auto'}} checked={!!settings.growth}
      onChange={e=>change({growth:e.target.checked})}/> {t('Inspect construction and finalists')}</label>
    {search==='sa'&&<label><input type="checkbox" data-serial-maxp="" style={{width:'auto'}} checked={!!settings.serial}
      onChange={e=>change({serial:e.target.checked})}/> {t('Use GeoDa serial search order')}</label>}
    {settings.growth&&<p>{t('Compare each retained partition before and after local search. The table supports up to 200,000 finalist row assignments.')}</p>}
    {settings.serial&&search==='sa'&&<p>{t('GeoDa’s serial candidate order can take longer, especially with many tied constructions.')}</p>}
  </section>;
}

export function MaxpGrowth({result:r,onSelect,selected}: { result: MaxpGrowthResult; onSelect: SelectSlots; selected: Set<number> }){
  const t=usePlotText();
  const g=r.growth,rows=g.finalists;
  const [chosen,pick]=useState<number | null>(null);
  const index=chosen!==null&&rows[chosen]?chosen:g.best;
  const row=rows[index];
  const moved=row.final.flatMap((v: number,i: number)=>v===row.initial[i]?[]:[i]);
  const freq:Record<number,number>={};
  g.counts.forEach((p: number)=>freq[p as keyof typeof freq]=(freq[p as keyof typeof freq]||0)+1);
  const max=Math.max(...Object.values<number>(freq)),p=r.groups.length;
  const num=(x: number)=>x.toFixed(3);
  return <section className="region-audit" data-maxp-candidates={rows.length} data-serial={g.serial}
      data-growth-bound={g.bound} data-winner={g.best} data-map-p={p}>
    <strong>{t('Construction')} · {g.counts.length.toLocaleString()} {t('attempts')}</strong>
    <p>{t('Each bar counts how often growth produced p regions before enclave assignment. The largest feasible p was')} {p}. {t('Local search compared')} {rows.length} {t('retained candidates.')}</p>
    <div style={{maxHeight:190,overflow:'auto'}}>
      {Object.entries<number>(freq).map(([k,count])=><div key={k} data-growth-p={k} data-frequency={count}
        style={{display:'grid',gridTemplateColumns:'56px 1fr 64px',alignItems:'center',marginBottom:4,fontVariantNumeric:'tabular-nums'}}>
        <span>p = {k}</span><span style={{background:'#e5eff1',height:11}}>
          <span style={{display:'block',height:'100%',background:+k===p?'#b5441e':'#167e8b',width:count/max*100+'%',minWidth:2}}/>
        </span>
        <span style={{textAlign:'right'}}>{count.toLocaleString()}</span>
      </div>)}
    </div>
    <p>{t('Finalists are sorted by initial within SS. The map shows the lowest final within SS.')}</p>
    <label>{t('Inspect finalist')}
      <select data-pick-finalist="" value={index} onChange={e=>pick(+e.target.value)}>
        {rows.map((v: MaxpGrowthRowItem,i: number)=><option key={i} value={i}>
          {i+1} · {num(v.initialSS)} → {num(v.withinSS)}{i===g.best?' · '+t('Winner'):''}
        </option>)}
      </select>
    </label>
    <p data-finalist-index={index} data-start-cost={row.initialSS} data-end-cost={row.withinSS}
      data-growth-seed={row.seed} data-local-seed={row.searchSeed}>
      {t('Construction seed')} {row.seed} · {t('Local search seed')} {row.searchSeed}<br/>
      {t('Within SS')} {num(row.initialSS)} → {num(row.withinSS)} · {t('Gain')} {num(row.initialSS-row.withinSS)}
    </p>
    <div className="abar">
      <button type="button" data-pick-best="" onClick={()=>pick(g.best)}>{t('Winner')} · {g.best+1}</button>
      <button type="button" data-maxp-moved={moved.length} disabled={!moved.length} onClick={()=>onSelect(moved,'replace')}>
        {t('Select reassigned')} · {moved.length}
      </button>
    </div>
    <p>{moved.filter((i: number)=>selected.has(i)).length} / {moved.length} {t('reassigned observations selected. Region IDs follow construction order during search.')}</p>
    <details>
      <summary>{t('Compare the legacy initial value')}</summary>
      <p>{t('The serial C++ report uses the last candidate’s initial SS')} ({num(rows.at(-1)!.initialSS)}).
        {t('The winning candidate started at')} {num(rows[g.best].initialSS)}.</p>
    </details>
  </section>;
}
