import type {LegacyRecord} from './types.ts';
import React from 'react';
import {groupOf} from './periods.ts';
import {TimeOperands} from './TimeOperands.tsx';
import { SpatialLag, RateWeightsPicker } from './SpatialLag.tsx';
import { calculatorRates } from './rateCalculations.ts';
import {usePlotText} from './locale.tsx';
import { operations,specialDefaults,dateDefaults } from './calculator-operations.ts';

type FieldCalculatorFields = LegacyRecord & {
  name: string;
};

export type FieldCalculatorSettings = LegacyRecord & {
  mode: string;
  op: string;
  x: string;
  y: string;
  a: string;
  b: string;
  name: string;
  scale: string;
  fixedShuffle: boolean;
  shuffleSeed: string;
  fixed: boolean;
  stream: string;
  seed: string;
  standard: boolean;
  diagonal: boolean;
  median: boolean;
  binary: boolean;
  dateColumnAll: boolean;
  dateColumn: string;
  dateConstant: string;
  dateFormat: string;
  datePart: string;
};

type FieldCalculatorClient = React.ComponentProps<typeof SpatialLag>['client'] & {
  openWeights: (epoch: string | number) => void;
};

type FieldCalculatorStats = LegacyRecord & {
  project: LegacyRecord & {activeWeights: string; weightNames: string[]};
  theme?: LegacyRecord & {time: {labels: string[]; groups: FieldCalculatorGroupItem[]}};
  time: LegacyRecord & {labels: string[]; groups: FieldCalculatorGroupItem[]};
  epoch: number | string;
};

type FieldCalculatorNext = Partial<FieldCalculatorSettings>;

type FieldCalculatorGroupItem = LegacyRecord & {
  name: string;
};


const labels = {special:'Special', univariate:'Univariate', bivariate:'Bivariate', lag:'Spatial Lag', rates:'Rates', date:'Date/Time', expression:'Expression'};
const hints = {
  enumerate: 'Number the current table order from 1. Ties stay in table order.',
  normal: 'A new sample is drawn for each preview. Apply keeps the previewed values.',
  uniform: 'Uniform draws from 0 up to 1. Apply keeps the previewed values.',
  shuffle: 'Randomly reassign the values, including missing observations. Apply keeps this permutation.',
  center: 'Subtract the mean. Requires complete values.',
  z: 'Subtract the mean and divide by the sample standard deviation. Requires complete values.',
  mad: 'Center and divide by the mean absolute deviation. Missing values stay missing.',
  adjust: 'Divide each value by the range. Constant columns stay unchanged.',
  range: 'Subtract the minimum and divide by the range. Constant columns stay unchanged.',
  invert: 'Zero becomes a missing value.',
  divide: 'Division by zero produces a missing value.',
  sqrt: 'Negative values become missing.',
  log10: 'Zero and negative values become missing.',
  ln: 'Zero and negative values become missing.',
  power: 'Results outside the real numbers become missing.',
};

export function FieldCalculator({children,field, fields, settings, update, warning, client, stats}: {
  children: React.ReactNode;
  field: string;
  fields: FieldCalculatorFields[];
  settings: FieldCalculatorSettings;
  update: (value: Partial<FieldCalculatorSettings>) => void;
  warning: string;
  client: FieldCalculatorClient;
  stats: FieldCalculatorStats;
}) {
  const t=usePlotText();
  const {mode, op, x, y, a, b} = settings;
  const numeric = fields.filter(c=>c.numeric);
  function change(next: FieldCalculatorNext) {
    const state={...settings,...next};
    for(const key of ['x','y']){
      if((next.mode||Object.hasOwn(next,key))&&!Object.hasOwn(next,key+'All'))state[key+'All']=false;
    }
    update(state);
  }
  function choose(id: string) {
    if (mode === id) return;
    if(id==='date')return update(dateDefaults);
    if(id==='special')return update(specialDefaults);
    if(id==='bivariate')return update({mode:id,op:'add',x:'',a:'',y:'',b:''});
    if(id==='univariate')return update({mode:id,op:'assign',x:'',a:''});
    const name=stats.project?.activeWeights||'';
    if (id==='lag') {
      return update({mode:id,op:'lag',x:'',name});
    }
    if (id==='rates') {
      return update({mode:id,op:'rate',x:'',y:'',scale:'1',name});
    }
    change({mode:id, op:operations[id as keyof typeof operations] ? Object.keys(operations[id as keyof typeof operations])[0] : '',
      x:numeric[0]?.name || '', y:numeric[1]?.name || '', a:'0', b:'1'});
  }
  function constant(key: string, title: string, value: number|string) {
    return <label>{t(title)}
      <input id={'calc-'+key} type="number" step="any" value={value}
        onChange={e=>change({[key]:e.target.value})} />
    </label>;
  }
  function operand(key: string, title: string, value: string, ckey: string, number: string) {
    return (
      <div className="tool-insert" style={{alignItems:'end'}}>
        <label style={{flex:1}}>{t(title)}
          <select id={'calc-'+key} value={value} onChange={e=>change({[key]:e.target.value})}>
            <option value="">{t('Constant…')}</option>
            {numeric.map(c=><option key={c.name}>{c.name}</option>)}
          </select>
        </label>
        {!value && <div style={{width:'44%'}}>{constant(ckey,'Value',number)}</div>}
      </div>
    );
  }
  const operator=operations[mode as keyof typeof operations]&&<label className={mode==='special'?'tool-wide':undefined}>{t('Operator')}
        <select id="calc-operation" value={op} onChange={e=>change({op:e.target.value})}>
          {Object.entries<string>(operations[mode as keyof typeof operations]).map(([name,label])=>
            <option key={name} value={name}>{t(label)}</option>)}
        </select>
      </label>;
  function describe(key: 'x'|'y',constant: string){
    const group=!!settings[key+'All']&&groupOf(stats.time??stats.theme?.time,settings[key]);
    return group?group.name+' ('+t('All Times')+')':settings[key]||constant||'…';
  }
  const left=describe('x',a),right=describe('y',b);
  const time=stats.time??stats.theme?.time;
  const resultGroup=time?.groups.find((g: FieldCalculatorGroupItem)=>g.name===field);
  const resultLabel=resultGroup?field+' ('+t('All Times')+')':field||t('Result');
  return <>
    <div className="spatial-method" role="group" aria-label={t('Calculator mode')}
      style={{gridTemplateColumns:'repeat(auto-fit, minmax(85px, 1fr))'}}>
      {Object.entries(labels).map(([id,label])=>
        <button key={id} id={'calc-'+id+(id==='expression' ? '-mode':'')} type="button"
          aria-pressed={mode===id} onClick={()=>choose(id)}>{t(label)}</button>)}
    </div>
    {children}
    {warning&&['lag','rates','date'].includes(mode)&&<small className="tool-wide" role="alert">{t(warning)}</small>}
    {mode==='lag' && <SpatialLag {...{field,settings,change,numeric,client}} epoch={stats.epoch} project={stats.project}/>}
    {mode==='rates' && <>
      <label>{t('Method')}
        <select id="calc-operation" value={op} onChange={e=>change({op:e.target.value})}>
          {Object.entries<string>(calculatorRates).map(([id,label])=><option key={id} value={id}>{t(label)}</option>)}
        </select>
      </label>
      {!['risk','ebstandard'].includes(op) && constant('scale','Rate multiplier',settings.scale)}
      {['x','y'].map((key,i)=><label key={key}>{t(i?'Base Variable':'Event Variable')}
        <select id={'calc-'+key} value={settings[key as "x"|"y"]} onChange={e=>change({[key]:e.target.value})}>
          <option value="">{t('Choose a variable')}</option>
          {numeric.map(c=><option key={c.name}>{c.name}</option>)}
        </select>
      </label>)}
      <RateWeightsPicker names={stats.project?.weightNames} value={settings.name} active={stats.project?.activeWeights}
        required={op.startsWith('spatial')} onChange={name=>change({name})} open={()=>client.openWeights(stats.epoch)}/>
      <small className="tool-wide">{t(op.startsWith('spatial')?'Each area and its neighbors count once.':
        op==='risk'?'Observed events divided by expected events.':
        op==='ebstandard'?'Standardized difference from the pooled rate.':
        'Use 1 for a per-person rate or 100000 for a rate per 100,000.')} {t('Missing inputs and zero bases produce missing results.')}</small>
    </>}
    {operations[mode as keyof typeof operations] && <>
      {mode==='bivariate'?<>
        <div className="tool-wide calc-pair">
          {operand('x','Left variable / constant',x,'a',a)}
          {operator}
          {operand('y','Right variable / constant',y,'b',b)}
        </div>
        <output id="calc-equation" className="tool-wide">
          {resultLabel} = {left} {({add:'+',subtract:'−',multiply:'×',divide:'/',power:'^'} as Record<string, string>)[op]} {right}
        </output>
      </>:<>
        {operator}
        {mode==='univariate'&&<>
          {operand('x','Variable / Constant',x,'a',a)}
          <output id="calc-equation" className="tool-wide">{resultLabel} = {op==='assign'?left:t(operations.univariate[op as keyof typeof operations.univariate])+' ('+left+')'}</output>
        </>}
      </>}
      {op==='shuffle' && <>
        <label><input type="checkbox" id="calc-fixed-shuffle" checked={!!settings.fixedShuffle}
          onChange={e=>change({fixedShuffle:e.target.checked,shuffleSeed:settings.shuffleSeed??'123456789'})}/>{t('Use specified seed')}</label>
        {settings.fixedShuffle&&<label>{t('Seed')}
          <input id="calc-shuffle-seed" type="number" min="0" max="4294967295" step="1"
            value={settings.shuffleSeed} onChange={e=>change({shuffleSeed:e.target.value})}/>
        </label>}
        {settings.fixedShuffle&&<small className="tool-wide">{t('Repeatable for the same source row order. Grouped periods move together.')}</small>}
      </>}
      {mode==='special'&&op!=='enumerate'&&<>
        <label><input type="checkbox" id="calc-fixed" checked={settings.fixed}
          onChange={e=>change({fixed:e.target.checked})}/>{t('Use specified seed')}</label>
        {settings.fixed&&<label>{t('Random number generator')}
          <select id="calc-stream" value={settings.stream??'classic'} onChange={e=>change({stream:e.target.value})}>
            <option value="classic">GeoDa · MT19937</option>
            <option value="splitmix">{t('Previous preview')} · SplitMix64</option>
          </select>
        </label>}
        {settings.fixed&&<label>{t('Seed')}
          <input id="calc-seed" type="number" min="0" max="4294967295" step="1"
            value={settings.seed} onChange={e=>change({seed:e.target.value})}/>
        </label>}
      </>}
      {op==='normal' && <>{constant('a','Mean',a)}{constant('b','Standard deviation',b)}</>}
      {(warning || hints[op as keyof typeof hints]) && <small className="tool-wide" role={warning?'alert':undefined}>
        {t(warning || hints[op as keyof typeof hints])}
      </small>}
    </>}
    <TimeOperands {...{settings,change,time,resultGroup}}/>
  </>;
}
