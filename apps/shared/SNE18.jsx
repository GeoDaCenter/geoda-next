import React from 'react';
import {NeighborSettings} from './MDS17.jsx';

// The chapter varies one option at a time. Preserve the user's seed on
// preset changes so differences cannot be due to a new initialization.
const standard={theta:.5,perplexity:30,iterations:5000,learningRate:200,momentum:.5,finalMomentum:.8,switch:250};
export const snePresets=[
  {label:'GeoDa defaults',params:standard},
  {label:'Theta 0',params:{...standard,theta:0}},
  {label:'Perplexity 50',params:{...standard,perplexity:50}},
  {label:'Perplexity 50 · switch 100',params:{...standard,perplexity:50,switch:100}}
];
export function sneOptions(params,options){
  const {localFit,match,neighbors,ties,compare}=options;
  return {...params,trace:true,localFit,
    ...(match ? {matchTest:{match,neighbors:Number(neighbors),ties,compare}} : {})};
}
export function SneSettings({columns,options,setOptions,preset,rows}){
  return <>
    <details style={{marginBottom:12}} data-sne-presets="">
      <summary>t-SNE Settings · presets</summary>
      <p>Replay the four 5,000-iteration examples with the same seed. Each uses Z scores and Euclidean distance.</p>
      {snePresets.map(({label,params},i)=><button key={label}
        type="button" data-sne-preset={i} disabled={3*params.perplexity>=rows}
        onClick={()=>preset(params)}>{label}</button>)}
    </details>
    <NeighborSettings {...{columns,options}} modify={value=>setOptions({...options,...value})} label="t-SNE"/>
  </>;
}
