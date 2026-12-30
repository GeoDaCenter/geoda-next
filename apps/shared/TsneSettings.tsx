import type {LegacyRecord} from './types.ts';
import {usePlotText} from './locale.tsx';
import React from 'react';
import {NeighborSettings} from './MultidimensionalScaling.tsx';

export type TsneSettingsOptions = {
  localFit: boolean;
  neighbors: number;
  ties: string;
  axisIteration?: number;
  match?: string;
  compare?: string[] | null;
  inspect?: number;
  legacyVp?: boolean;
};

// The chapter varies one option at a time. Preserve the user's seed on
// preset changes so differences cannot be due to a new initialization.
const standard={theta:.5,perplexity:30,iterations:5000,learningRate:200,momentum:.5,finalMomentum:.8,switch:250};
export const snePresets=[
  {label:'GeoDa defaults',params:standard},
  {label:'Theta 0',params:{...standard,theta:0}},
  {label:'Perplexity 50',params:{...standard,perplexity:50}},
  {label:'Perplexity 50 · switch 100',params:{...standard,perplexity:50,switch:100}}
];
export function sneOptions(params: LegacyRecord,options: TsneSettingsOptions){
  const {localFit,match,neighbors,ties,compare}=options;
  return {...params,trace:true,localFit,...(options.inspect!=null?{inspect:+options.inspect}:{}),...(options.legacyVp?{legacyVp:true}:{}),
    ...(match ? {matchTest:{match,neighbors:Number(neighbors),ties,compare}} : {})};
}
export function SneSettings({labelFor,columns,options,setOptions,preset,rows,ids}: {
  labelFor: (field: string) => string;
  columns: string[];
  options: TsneSettingsOptions;
  setOptions: (value: LegacyRecord) => void;
  preset: (value: LegacyRecord) => void;
  rows: number;
  ids: string[];
}){
  const t=usePlotText();
  return <>
    <details style={{marginBottom:12}} data-sne-presets="">
      <summary>{t('t-SNE Settings · presets')}</summary>
      <p>{t('Replay the four 5,000-iteration examples with the same seed. Each uses Z scores and Euclidean distance.')}</p>
      {snePresets.map(({label,params},i)=><button key={label}
        type="button" data-sne-preset={i} disabled={3*params.perplexity>=rows}
        onClick={()=>preset(params)}>{t(label)}</button>)}
    </details>
    <label>
      <input data-legacy-vp="" type="checkbox" style={{width:16,minHeight:16,verticalAlign:'middle'}}
        checked={!!options.legacyVp} onChange={e=>setOptions({...options,legacyVp:e.target.checked})}/>
      {t('GeoDa 1.x compatibility')}
    </label>
    {options.legacyVp&&<small>{t('Replay the original macOS neighbor search. Tied observations can retain themselves as neighbors.')}</small>}
    {ids&&rows<=1000&&<label>{t('Inspect cost and Barnes–Hut cells')}
      <select data-inspect-force="" value={options.inspect??''}
        onChange={e=>setOptions({...options,inspect:e.target.value===''?undefined:+e.target.value})}>
        <option value="">{t('None')}</option>
        {ids.map((key,i)=><option key={key} value={i}>ID {key}</option>)}
      </select>
    </label>}
    <NeighborSettings {...{labelFor,columns,options}} modify={value=>setOptions({...options,...value})} label="t-SNE"/>
  </>;
}
