import React from 'react';
import {groupOf} from './time20.mjs';
import {TimeOperands32} from './Table32.jsx';
import { Lag22, RateWeights22 } from './Lag22.jsx';
import { rateTools } from './rates19.cjs';
import {usePlotText} from './locale.jsx';
import { operations,specialDefaults } from './Calculator17.mjs';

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

export function Calculator17({children,field, fields, settings, update, warning, client, stats}) {
  const t=usePlotText();
  const {mode, op, x, y, a, b} = settings;
  const numeric = fields.filter(c=>c.numeric);
  function change(next) {
    const state={...settings,...next};
    for(const key of ['x','y']){
      if((next.mode||Object.hasOwn(next,key))&&!Object.hasOwn(next,key+'All'))state[key+'All']=false;
    }
    update(state);
  }
  function choose(id) {
    if (mode === id) return;
    if(id==='special')return update(specialDefaults);
    if(id==='bivariate')return update({mode:id,op:'add',x:'',a:'',y:'',b:''});
    if(id==='univariate')return update({mode:id,op:'assign',x:'',a:''});
    const name=stats.project?.activeWeights||'';
    if (id==='lag') {
      const x=numeric.find(c=>c.name==='SERV_16')?.name||numeric[0]?.name||'';
      return update({mode:id,op:'lag',x,name});
    }
    if (id==='rates') {
      const names=numeric.map(c=>c.name);
      const [x,y]=[['gdp','pop'],['DIS20','PTOT20']].find(pair=>pair.every(c=>names.includes(c)))||names;
      return update({mode:id,op:'rate',x:x??'',y:y??'',scale:'1',name});
    }
    change({mode:id, op:operations[id] ? Object.keys(operations[id])[0] : '',
      x:numeric[0]?.name || '', y:numeric[1]?.name || '', a:'0', b:'1'});
  }
  function constant(key, title, value) {
    return <label>{t(title)}
      <input id={'calc-'+key} type="number" step="any" value={value}
        onChange={e=>change({[key]:e.target.value})} />
    </label>;
  }
  function operand(key, title, value, ckey, number) {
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
  const operator=operations[mode]&&<label className={mode==='special'?'tool-wide':undefined}>{t('Operator')}
        <select id="calc-operation" value={op} onChange={e=>change({op:e.target.value})}>
          {Object.entries(operations[mode]).map(([name,label])=>
            <option key={name} value={name}>{t(label)}</option>)}
        </select>
      </label>;
  function describe(key,constant){
    const group=settings[key+'All']&&groupOf(stats.time??stats.theme?.time,settings[key]);
    return group?group.name+' ('+t('All Times')+')':settings[key]||constant||'…';
  }
  const left=describe('x',a),right=describe('y',b);
  return <>
    <div className="spatial-method" role="group" aria-label={t('Calculator mode')}
      style={{gridTemplateColumns:'repeat(auto-fit, minmax(85px, 1fr))'}}>
      {Object.entries(labels).map(([id,label])=>
        <button key={id} id={'calc-'+id+(id==='expression' ? '-mode':'')} type="button"
          aria-pressed={mode===id} onClick={()=>choose(id)}>{t(label)}</button>)}
    </div>
    {children}
    {mode==='lag' && <Lag22 {...{field,settings,change,numeric,client}} epoch={stats.epoch} project={stats.project}/>}
    {mode==='rates' && <>
      <label>Method
        <select id="calc-operation" value={op} onChange={e=>change({op:e.target.value})}>
          {Object.entries(rateTools).map(([id,label])=><option key={id} value={id}>{t(label)}</option>)}
        </select>
      </label>
      {op!=='risk' && constant('scale','Rate multiplier',settings.scale)}
      {['x','y'].map((key,i)=><label key={key}>{i?'Base Variable':'Event Variable'}
        <select id={'calc-'+key} value={settings[key]} onChange={e=>change({[key]:e.target.value})}>
          {!settings[key] && <option value="">Choose a variable…</option>}
          {numeric.map(c=><option key={c.name}>{c.name}</option>)}
        </select>
      </label>)}
      {op.startsWith('spatial') && <RateWeights22 names={stats.project?.weightNames} value={settings.name}
        onChange={name=>change({name})}/>}
      <small className="tool-wide">{op.startsWith('spatial')?'The focal area and neighbors each count once. For continuous weights divide two spatial lags. ':
        op==='risk'?'Observed events divided by expected events. ':'Use 1 for the rate per person, or 100000 for a rate per 100,000. '}
        Events must be nonnegative and the base must be positive.</small>
    </>}
    {operations[mode] && <>
      {mode==='bivariate'?<>
        <div className="tool-wide calc-pair">
          {operand('x','Left variable / constant',x,'a',a)}
          {operator}
          {operand('y','Right variable / constant',y,'b',b)}
        </div>
        <output id="calc-equation" className="tool-wide">
          {field||t('Result')} = {left} {({add:'+',subtract:'−',multiply:'×',divide:'/',power:'^'})[op]} {right}
        </output>
      </>:<>
        {operator}
        {mode==='univariate'&&operand('x','Variable / Constant',x,'a',a)}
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
        {settings.fixed&&<label>{t('Seed')}
          <input id="calc-seed" type="number" min="0" max="4294967295" step="1"
            value={settings.seed} onChange={e=>change({seed:e.target.value})}/>
        </label>}
      </>}
      {op==='normal' && <>{constant('a','Mean',a)}{constant('b','Standard deviation',b)}</>}
      {(warning || hints[op]) && <small className="tool-wide" role={warning?'alert':undefined}>
        {t(warning || hints[op])}
      </small>}
    </>}
    <TimeOperands32 {...{settings,change}} time={stats.time??stats.theme?.time}/>
  </>;
}
