import type {SpatialClusteringResult} from './SpatialClustering.tsx';
import type {LegacyRecord, StudyData, SelectSlots, RunModel} from './types.ts';
import {usePlotText} from './locale.tsx';
import React from 'react';
import {SaveHierarchy} from './HierarchicalClustering.tsx';
import {RegionTable} from './SpatialClustering.tsx';


type ZoningSettingsResult = {
  values: number[];
};


// Only the printed Ceará presets use whole residents. User-defined sums may be fractional.
const textbookPopulation=(column: number[],percent: number)=>Math.floor(column.reduce((s: number,v: number)=>s+v,0)*percent/100);
export function zoningDefaults(method: string,options: LegacyRecord,data: StudyData){
  return {...options,seed:123456789,...(method==='azp'?{k:12,iterations:1}:
    {boundField:'pop',bound:textbookPopulation(data.columns.pop,10),minSize:1,starts:99,iterations:1})};
}
export const annealing={search:'sa',cooling:.8,iterations:5};
export const zonePresets={
  greedy:{search:'azp',starts:1},tabu:{search:'tabu',tabu:10,iterations:15,starts:1},
  tabu50:{search:'tabu',tabu:50,iterations:25,starts:1},
  sa:{search:'sa',cooling:.85,iterations:1,starts:1},
  sa5:{search:'sa',cooling:.85,iterations:5,starts:1},
  anneal:{...annealing,starts:1},arisel10:{...annealing,starts:10},arisel50:{...annealing,starts:50},
  schc:{...annealing,starts:1}
};
export function populationPreset(percent: number,pop: number[]){
  return {boundField:'pop',bound:textbookPopulation(pop,percent),minSize:1,
    ...(percent===10?{starts:99,search:'azp',iterations:1,cooling:.85}
      :{starts:9999,search:'sa',iterations:5,cooling:.9})};
}
const labels={greedy:'AZP',tabu:'Tabu',tabu50:'Tabu 50 / 25',sa:'SA',sa5:'SA · Maxit 5',
  anneal:'SA · 0.8',arisel10:'ARiSeL 10',arisel50:'ARiSeL 50',schc:'Start with SCHC'};
export function ZoningSettings({kind,data,chapter,params,change,schc}: {
  kind: string;
  data: StudyData;
  chapter: boolean;
  params: Record<string,string|number>;
  change: (value: Record<string,string|number>, enabled: boolean) => void;
  schc: boolean;
}){
  const t=usePlotText();
  const variable=kind==='maxp';
  return <section>
    {!variable && <>
      <label><input type="checkbox" style={{width:'auto',marginRight:5}} data-arisel="" checked={+params.starts>1}
        onChange={e=>change({starts:e.target.checked?10:1,initialField:''},false)}/> {t('ARiSeL · multiple initial regions')}</label>
      <label><input type="checkbox" style={{width:'auto',marginRight:5}} data-schc-start="" checked={schc}
        onChange={e=>change({starts:1,initialField:''},e.target.checked)}/> {t('Start with SCHC · Ward')}</label>
    </>}
    {chapter && <details>
      <summary>Ceará · {t(variable?'Population thresholds':'Search options')}</summary>
      <div style={{display:'flex',gap:4,flexWrap:'wrap',padding:'7px 0'}}>
        {variable?[10,5,3].map(p=><button type="button" key={p} data-zone={'max'+p}
          onClick={()=>change(populationPreset(p,data.columns.pop),false)}>{p}% {t('of population')}</button>):
          Object.entries(zonePresets).map(([name,o])=><button type="button" key={name} data-zone={name}
            onClick={()=>change({...o,initialField:''},name==='schc')}>{t(labels[name as keyof typeof labels])}</button>)}
      </div>
    </details>}
    {variable && +params.starts>100 && <p>{t('Searching')} {params.starts} {t('initial partitions. This can take longer than a default run.')}</p>}
  </section>
}
export function ZoningSummary({labelFor,result:r,data,selected,onSelect,run,kind,output}: {
  labelFor: (field: string) => string;
  result: ZoningSettingsResult;
  data: StudyData;
  selected: Set<number>;
  onSelect: SelectSlots;
  run: RunModel;
  kind: string;
  output: [string, (value: string) => void];
}){
  const t=usePlotText();
  return <>
    <SaveHierarchy {...{data,run,output}} result={{labels:r.values,model:kind}}/>
    <details>
      <summary>{t('Region centers and within SS')}</summary>
      <RegionTable labelFor={labelFor} result={r as SpatialClusteringResult} {...{selected,onSelect}}/>
    </details>
  </>;
}
