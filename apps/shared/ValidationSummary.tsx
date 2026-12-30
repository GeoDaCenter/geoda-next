import React from 'react';
import {ReportTextArea} from './TextReport.tsx';
import {usePlotText} from './locale.tsx';

type ValidationMetrics = {
  values: number[];
  balance: {n: number; entropy: number; stdEntropy: number; simpson: number; stdSimpson: number};
  detail: ValidationSummaryDetailItem[];
  ids: import('./partition-matching.ts').ClusterId[];
  sizes: number[];
  connected: boolean;
  neighbors: number;
  joins: number;
  ratio: number;
};

type ValidationSummaryFragmentation = {
  n: number;
  entropy: number;
  stdEntropy: number;
  simpson: number;
  stdSimpson: number;
  min: number;
  max: number;
  mean: number;
};

type ValidationSummaryDetailItem = {
  fragmentation: ValidationSummaryFragmentation;
  neighbors: number;
  joins: number;
  ratio: number;
  area: number;
  perimeter: number;
  ipq: number;
  diameter: number;
  stepsPerObservation: number;
};


// Format Rust's per-partition statistics. Keep the printed report only,
// without retaining paths, row memberships or full geometries.
export function validationText(p: ValidationMetrics,name: string,epsg: number,t: (label: string) => string){
  const f=(v: number,n=4)=>v==null?'—':v.toFixed(n);
  const row=(values: (string|number)[])=>values.map((x)=>String(x).replace(/[\r\n\t]/g,' ')).join('\t');
  const b=p.balance,n=p.values.length;
  const lines=[t('Spatial Validation'),row([t('Variable'),name])];
  const section=(title: string,heads: string[],rows: (string|number)[][])=>{
    lines.push('',t(title),row(heads.map(t)),...rows.map(row));
  };
  section('Fragmentation',['Clusters','Entropy','Entropy*','Simpson','Simpson*'],
    [[b.n,f(b.entropy),f(b.stdEntropy),f(b.simpson),f(b.stdSimpson)]]);
  if(p.connected)lines.push('',t('Subcluster Fragmentation'),t('All original clusters are connected. No moves are needed.'));
  else section('Subcluster Fragmentation',['Cluster','N','Fraction','#Sub','Entropy','Entropy*','Simpson','Simpson*','Min','Max','Mean'],
    p.detail.map(({fragmentation:s}: { fragmentation: ValidationSummaryFragmentation },i: number)=>[p.ids[i],p.sizes[i],f(p.sizes[i]/n),s?.n??0,f(s?.entropy),f(s?.stdEntropy),
      f(s?.simpson),f(s?.stdSimpson),s?.min??'—',s?.max??'—',f(s?.mean)]));
  section('Join count ratio',['Cluster','N','Neighbors','Joins','Ratio'],
    [...p.detail.map((s: ValidationSummaryDetailItem,i: number)=>[p.ids[i],p.sizes[i],s.neighbors,s.joins,f(s.ratio)]),[t('All'),n,p.neighbors,p.joins,f(p.ratio)]]);
  if(p.connected){
    lines.push('',row(['EPSG',epsg,epsg===4326?t('Planar degrees and square degrees'):t('Metres and square metres')]));
    section('Compactness',['Cluster','Area','Perimeter','IPQ'],p.detail.map((s: ValidationSummaryDetailItem,i: number)=>[p.ids[i],f(s.area),f(s.perimeter),f(s.ipq,6)]));
    section('Diameter',['Cluster','Steps','Steps / N'],p.detail.map((s: ValidationSummaryDetailItem,i: number)=>[p.ids[i],s.diameter,f(s.stepsPerObservation,6)]));
  }else for(const title of ['Compactness','Diameter'])lines.push('',t(title),t('Unavailable for disconnected clusters.'));
  return lines.join('\n');
}

export function ValidationSummary({count,text,epoch}: { count: number; text: string; epoch: number|string }){
  const title=usePlotText()('Spatial Validation Summary');
  return <details data-validation-summary="">
    <summary>{title} ({count})</summary>
    <ReportTextArea {...{title,text,epoch}} name="Spatial-Validation" height={330} selectAttrs={{'data-validation-select':''}}/>
  </details>;
}
