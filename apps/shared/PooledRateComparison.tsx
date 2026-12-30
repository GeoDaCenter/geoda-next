import {errorMessage} from './errorMessage.ts';
import type {StudyData, SelectSlots, RunModel} from './types.ts';
import React,{useState} from 'react';
import {usePlotText} from './locale.tsx';
import {Regions} from './Advanced.tsx';
import {poolRates,pooledRateColumns} from './pooledRates.ts';

type PooledRatesOrigin = import('./ClusterValidation.tsx').ClusterValidationResult['origin'];

type PooledRatesTarget = import('./ClusterValidation.tsx').ClusterValidationResult['origin'];

type PooledRatesModel = ReturnType<typeof poolRates>;

type PooledRatesGroupItem = {
  id: number;
  slots: number[];
  events: number;
  base: number;
  rate: number;
};


const mode=(e: Pick<MouseEvent, 'shiftKey' | 'altKey' | 'ctrlKey' | 'metaKey'>)=>e.shiftKey?'add':e.ctrlKey||e.metaKey?'toggle':'replace';
const fmt=(v: number)=>v.toFixed(5);

export function PooledRates({onDisplay,data,origin,target,titles,selected,onSelect,onPreview,onCancel,run}: {
  onDisplay: (enabled: boolean) => void;
  data: StudyData & {geometry:import('./types.ts').StudyGeometry[]};
  origin: PooledRatesOrigin;
  target: PooledRatesTarget;
  titles: string[];
  selected: number[];
  onSelect: SelectSlots;
  onPreview?: SelectSlots;
  onCancel?: () => void;
  run?: RunModel;
}){
  const t=usePlotText(),[index,choose]=useState('raw'),[open,toggle]=useState(false);
  const cols=Object.keys(data.columns);
  const sample=cols.includes('zik_1q')&&cols.includes('pop_zikv');
  const [x,event]=useState(sample?'zik_1q':cols[0]);
  const [y,base]=useState(sample?'pop_zikv':cols[1]);
  const [minimum,limit]=useState(sample?'100000':'0'),[scale,factor]=useState('100000');
  const [prefix,edit]=useState('Pool'),[busy,wait]=useState(false);
  const [model,show]=useState<PooledRatesModel | null>(null),[error,fail]=useState('');
  React.useEffect(()=>{onDisplay?.(!!model&&open)},[open,model]);
  function calculate(){
    fail('');show(null);
    try{
      if(!scale||!minimum||x===y)throw Error('Choose different fields and complete the multiplier and minimum base.');
      show(poolRates(data.columns[x],data.columns[y],origin.values,target.values,+minimum,+scale));
    }catch(e){fail(errorMessage(e))}
  }
  async function save(){
    if(!model)return;
    wait(true);fail('');
    try{await run?.({model:'save_mds',keys:data.keys,fields:pooledRateColumns(model,prefix)})}
    catch(e){fail(errorMessage(e))}
    finally{wait(false)}
  }
  const change=(fn: (name: string) => void)=>(e: React.ChangeEvent<HTMLSelectElement | HTMLInputElement>)=>{fn(e.target.value);show(null);fail('')};
  const field=(value: string,fn: (value: string) => void,label: string)=><label>{label}<select value={value} onChange={change(fn)}>
    {cols.map(c=><option key={c}>{c}</option>)}</select></label>;
  function chart(name: string,m: 'raw'|'a'|'b'){
    const row=model![m],largest=row.groups[0];
    const pointColors=row.values.map((rate: number)=>rate>model!.overall.rate?'#6b3697':'#b1e1de');
    return <section key={m} hidden={index!==m} data-summary131={m} data-number={row.groups.length}>
      <h3>{name}</h3>
      <Regions {...{data,onPreview,onCancel,onSelect,mode,pointColors}} selected={new Set(selected)} values={row.values}/>
      <p>Maximum {fmt(largest.rate)}<br/>{largest.events} / {largest.base}</p>
      <button type="button" data-above131={row.above.length} disabled={!row.above.length}
        onClick={()=>onSelect(row.above,'replace')}>Above · {row.above.length} rows</button>
      <button type="button" data-flag131={row.flagged} disabled={!row.small.length}
        onClick={()=>onSelect(row.small,'replace')}>Small base · {row.flagged} of {row.groups.length}</button>
    </section>;
  }
  return <details onToggle={e=>toggle(e.currentTarget.open)} data-pooled131="">
    <summary>{t('Compare rates across regional boundaries')}</summary>
    <p>Pool counts before dividing. The minimum flags small denominators in the existing solutions.
      It does not exclude observations or change the partitions.</p>
    <div className="top21">
      {field(x,event,'Event')}{field(y,base,'Base')}
      <label>Multiplier<input type="number" min="0" step="any" value={scale} onChange={change(factor)}/></label>
      <label>Minimum base<input type="number" min="0" step="any" value={minimum} onChange={change(limit)}/></label>
      <button type="button" data-pool131="" onClick={calculate}>Compare rates</button>
    </div>
    {error&&<p role="alert">{error}</p>}
    {model&&<>
      <p>Overall rate · {model.overall.events} / {model.overall.base} × {scale} = <strong data-overall131="">{fmt(model.overall.rate)}</strong>.
        Purple marks rates above this value. Teal marks rates at or below it.</p>
      <div className="top21">{['raw','a','b'].map((m,i)=><button key={m} aria-pressed={index===m}
        onClick={()=>choose(m)}>{i?titles[i-1]:t('Original units')}</button>)}</div>
      <div>
        {chart(t('Original units'),'raw')}{chart(titles[0],'a')}{chart(titles[1],'b')}
      </div>
      <button type="button" data-switch131={model.changed.length} disabled={!model.changed.length}
        onClick={()=>onSelect(model.changed,'replace')}>Select rows that cross the overall rate between partitions · {model.changed.length}</button>
      <details>
        <summary>Regional totals and rates</summary>
        <table><thead><tr><th>Partition</th><th>Region</th><th>Event</th><th>Base</th><th>Rate</th></tr></thead>
          <tbody>{[model.a,model.b].map(({groups},i)=>groups.map((row: PooledRatesGroupItem)=><tr key={i+'-'+row.id}>
            <td>{titles[i]}</td><td><button type="button" onClick={()=>onSelect(row.slots,'replace')}>
              {i?target.ids[row.id-1]:origin.ids[row.id-1]}</button></td>
            <td>{row.events}</td><td>{row.base}</td><td>{fmt(row.rate)}</td>
          </tr>))}</tbody>
        </table>
      </details>
      {run&&<div className="top21">
        <label>Prefix<input value={prefix} onChange={e=>edit(e.target.value)}/></label>
        <small>Assign each region’s rate to its members. _A = {titles[0]}, _B = {titles[1]}.</small>
        <button type="button" data-save131="" disabled={busy||!prefix.trim()} onClick={save}>Save rates to Table</button>
      </div>}
    </>}
  </details>;
}
