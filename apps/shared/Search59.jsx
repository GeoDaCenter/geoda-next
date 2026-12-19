import React,{useState} from 'react';
import {Acceptance83} from './Acceptance83.jsx';

const n=v=>v.toFixed(4);
export const autoTabu59=(rows,k)=>Math.max(10,Math.floor(rows/Math.max(2,+k||2)));
export function prepareSearch59(opts,rows,params,schc,settings){
  const auto=params.search==='tabu' && params.iterations==='';
  return {...opts,statistics:true,searchTrace:settings.trace,
    ...(params.search==='sa'&&settings.serial?{serialSa:true}:{}),
    seed:settings.seeded?opts.seed:Math.floor(Math.random()*2147483647),
    iterations:auto?autoTabu59(rows,opts.k):opts.iterations,
    ...(schc?{initialSchc:true}:{})};
}

// The engine renumbers the final map in descending order of size. The
// search log keeps construction IDs until the last move so an ID change
// here always means a real reassignment.
export function Search59({result,data,onSelect}){
  const [index,pick]=useState(0);
  const {searchTrace:t,searchOptions:o}=result;
  const {withinSS,initialSS,betweenRatio}=result.metrics;
  const moved=t.final.flatMap((r,i)=>r===t.initial[i]?[]:[i]);
  const tabu=o.search==='tabu',sa=o.search==='sa';
  const branch=tabu?'AZP-Tabu Search':sa?'AZP-Simulated Annealing':'AZP';
  const step=t.steps[index],sample=step?.proposal;
  const slot=tabu?step?.slot:sample?.slot;
  const source=o.initialField|| (o.initialSchc?'SCHC · Ward':o.starts>1?'ARiSeL':'Region growth');
  const wss=t.steps.map(s=>s.wss);
  const lo=Math.min(initialSS,...wss),span=Math.max(initialSS,...wss)-lo||1;
  const px=i=>10+480*i/Math.max(1,wss.length-1),py=v=>93-80*(v-lo)/span;
  return <section className="region-audit" data-search-method={o.search} data-source={source} data-search-seed={o.seed}>
    <strong>{branch} · {source}</strong>
    <p>Seed {o.seed} · {o.k} regions {tabu?'· Tabu Length '+o.tabu+' · ConvTabu '+o.iterations:
      sa?'· Cooling Rate '+o.cooling+' · Maxit '+o.iterations:''}</p>
    <p>Within SS {n(initialSS)} → {n(withinSS)} · Between / Total {n(betweenRatio)}</p>
    <button data-reassigned={moved.length} type="button" disabled={!moved.length} onClick={()=>onSelect(moved,'replace')}>
      Select reassigned observations · {moved.length}</button>
    <p>Search IDs track each region from the start. The map renumbers final regions by size.</p>
    {t.starts.length>1&&<details>
      <summary>ARiSeL · {o.starts} starts · chosen seed <b data-chosen-start={t.chosen}>{t.starts[t.chosen].seed}</b></summary>
      <p>The first re-run repeats the original seed. Each distinct seed appears once. Search starts from the lowest feasible within SS.</p>
      <div style={{maxHeight:160,overflow:'auto'}}><table>
        <thead><tr><th>Seed</th><th>Within SS</th><th>Feasible</th></tr></thead>
        <tbody>{t.starts.map((s,i)=><tr key={i} data-candidate-start={s.seed} style={i===t.chosen?{background:'#d1ede8'}:{}}>
          <td>{s.seed}</td><td>{n(s.wss)}</td><td>{s.feasible?'Yes':'No'}</td></tr>)}</tbody>
      </table></div>
    </details>}
    {step&&<>
      <p>{tabu?'Moves · Blue shows current SS and orange the best partition retained.':'Cooling schedule · Lowest SS after each temperature.'}</p>
      <svg viewBox="0 0 500 105" style={{width:'100%',maxHeight:145}} aria-label="Within SS by search step">
        {[0,1,2].map(i=><line key={i} x1="10" y1={13+i*40} x2="490" y2={13+i*40} stroke="#dce7ed"/>)}
        <polyline fill="none" stroke="#08759a" strokeWidth="2" points={wss.map((v,i)=>px(i)+','+py(v)).join(' ')}/>
        {tabu&&<polyline fill="none" stroke="#cc591c" strokeWidth="1.8" strokeDasharray="3 2" points={t.steps.map((s,i)=>px(i)+','+py(s.best)).join(' ')}/>}
        <circle r="4" fill="#17354d" cx={px(index)} cy={py(step.wss)}/>
      </svg>
      <label>{tabu?'Move':'Temperature step'} {index+1} / {t.total}{t.total>t.steps.length?' · first '+t.steps.length+' available':''}
        <input aria-label="Search step" type="range" min={1} max={t.steps.length} step="1" value={index+1} onChange={e=>pick(+e.target.value-1)}/></label>
      {step.audit&&<Acceptance83 steps={t.steps} index={index} pick={pick}/>}
      <div data-search-step={index+1} data-search-wss={step.wss} data-counter={step.counter}>
        {tabu?<p>Region {step.from} → {step.to} · SS {n(step.wss)} · best {n(step.best)}
          {step.aspiration?' · Aspiration overrides the tabu list':''}. ConvTabu counter {step.counter} (resets to 1 on improvement).</p>:
          <p>Temperature {step.temperature.toPrecision(5)} · SS {n(step.before)} → {n(step.wss)} · {step.counter} consecutive rounds without improvement.</p>}
        {sample&&<p>First uphill proposal · ΔSS {n(sample.delta)} · probability exp(−ΔSS × N / (SS × T)) = {n(sample.probability)}.
          Random draw {n(sample.draw)} · {sample.draw<sample.probability?'accepted':'rejected'}.</p>}
        {slot!=null&&<button data-search-slot={slot} type="button" onClick={()=>onSelect([slot],'replace')}>
          Select {tabu?'moved':'proposed'} observation · {data.keys[slot]}</button>}
      </div>
    </>}
  </section>;
}
