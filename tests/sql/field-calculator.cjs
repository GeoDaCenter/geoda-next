// node tests/sql/field-calculator.cjs <directory with Guerry.arrow>
// Vol. 1 §2.4.2 formulas independently evaluated below. §2.5 Fig. 2.25
// supplies the published November total. No visible browser window.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {web} = require('./web.mts');
const out = process.argv[2];

async function exercise(createEngine, createTools, bytes) {
  const {arrow, expressions, dates, dateRows, invalid} = JSON.parse(new TextDecoder().decode(bytes));
  const db = await createEngine();
  try {
    await db.register('geoda',new Uint8Array(arrow));
    const tools = createTools(db);
    const run = expression => tools({op:'calculate',field:'Check17',expression});
    const result = {keys:null, values:{}, negative:[], dates:{}};
    for (const [name, expr] of Object.entries(expressions)) {
      const {keys, values} = await run(expr);
      if (result.keys && JSON.stringify(keys)!==JSON.stringify(result.keys)) throw Error('Unstable keys');
      result.keys = keys;
      result.values[name] = values;
    }
    await db.query("UPDATE geoda SET Litercy=NULL WHERE __geoda_id='01'");
    for (const [name, expr] of Object.entries(invalid)) {
      try { await run(expr); }
      catch (e) {
        if (!/without missing values|undefined or zero/.test(e.message)) throw e;
        result.negative.push(name);
      }
    }
    await db.query(`CREATE OR REPLACE TABLE geoda AS
      SELECT id AS __geoda_id, ts AS "Date" FROM (VALUES ${dateRows}) v(id,ts)`);
    for (const [name, expr] of Object.entries(dates)) {
      const {keys, values} = await run(expr);
      result.dates[name] = Object.fromEntries(keys.map((key,i)=>[key,values[i]]));
    }
    return result;
  } finally { await db.close(); }
}

function verify({keys,values,negative,dates}, features, raw) {
  const rows = new Map(features.map(({properties:p})=>[p.CODE_DE,p]));
  assert.deepEqual(keys,[...rows.keys()].sort());
  const x = keys.map(k=>rows.get(k).Litercy);
  const mu = x.reduce((s,v)=>s+v,0) / x.length;
  const sd = Math.sqrt(x.reduce((s,v)=>s+(v-mu)**2,0)/(x.length-1));
  const mad = x.reduce((s,v)=>s+Math.abs(v-mu),0)/x.length;
  const low = Math.min(...x), span = Math.max(...x)-low;
  const expected = {
    assign:v=>v, negate:v=>-v, invert:v=>1/v, sqrt:Math.sqrt, log10:Math.log10, ln:Math.log,
    center:v=>v-mu, z:v=>(v-mu)/sd, mad:v=>(v-mu)/mad,
    adjust:v=>v/span, range:v=>(v-low)/span, add:(v,w)=>v+w,
    subtract:(v,w)=>v-w, multiply:(v,w)=>v*w, divide:(v,w)=>v/w, power:v=>v**2,
    constant:()=>-0.25,rangeConstant:()=>7, divideZero:()=>null, invertZero:()=>null,
    badSqrt:()=>null, badLog:()=>null, badPower:()=>null, zeroNegative:()=>null,
  };
  let maxError=0;
  for (const [name,fn] of Object.entries(expected)) {
    assert.equal(values[name].length,x.length);
    keys.forEach((key,i)=>{
      const want=fn(x[i],rows.get(key).Crm_prs), got=values[name][i];
      if (want===null) return assert.equal(got,null,name+' '+key);
      assert(Number.isFinite(got),name+' '+key);
      const error = Math.abs(want-got);
      assert(error<1e-10, name+' '+key+' '+error);
      maxError=Math.max(maxError,error);
    });
  }
  assert.deepEqual(negative,['z','center','constantZ']);
  assert.deepEqual(values.shuffle.slice().sort(), x.slice().sort());
  assert.notDeepEqual(values.shuffle,x);
  for (const name of ['uniform','normal']) {
    assert.equal(values[name].length,85);
    assert(values[name].every(Number.isFinite));
    assert.equal(new Set(values[name]).size,85);
  }
  assert(values.uniform.every(v=>v>=0 && v<1));
  let november=0;
  for (const {properties:{Date:ts,ID}} of raw) {
    const [,m,d,y,h,mi,s,part]=ts.match(/^(\d+)\/(\d+)\/(\d+) (\d+):(\d+):(\d+) (AM|PM)$/);
    const hour=(+h%12)+(part==='PM'?12:0);
    const expected={Year:+y,Month:+m,Day:+d,Hour:hour,Minute:+mi,Second:+s};
    for (const [key,value] of Object.entries(expected))
      assert.equal(dates[key][ID],value,key+' '+ID);
    if (dates.Month[ID]===11) november++;
  }
  assert.equal(november,207);
  return {maxError,deterministic:Object.keys(expected).length,randomChecks:['shuffle','uniform','normal'],
    keys:keys.length,negative,dates:Object.keys(dates),rows:raw.length,november};
}

(async()=>{
  const {formula,dateFormula,dates,operations} = await import('../../apps/shared/calculator-operations.ts');
  const arrow = [...fs.readFileSync(path.join(out,'Guerry.arrow'))];
  const features = requireData('Guerry'), raw = requireData('Carjackings');
  function requireData(name) {
    return JSON.parse(fs.readFileSync('assets/demo/'+name+'.geojson')).features;
  }
  const expressions={};
  for (const op of Object.values(operations).flatMap(group=>Object.keys(group))) {
    if (op==='enumerate') continue; // Table order, tested with the page client
    expressions[op]=formula({op,x:'Litercy',y:op==='power'?'':'Crm_prs',a:'0',b:'2'});
  }
  Object.assign(expressions,{
    constant:formula({op:'assign',a:'-.25'}),rangeConstant:formula({op:'range',a:'7'}),
    divideZero:formula({op:'divide',x:'Litercy',b:'0'}),invertZero:formula({op:'invert',a:'0'}),
    badSqrt:formula({op:'sqrt',a:'-2'}),badLog:formula({op:'ln',a:'0'}),
    badPower:formula({op:'power',a:'-2',b:'.5'}),zeroNegative:formula({op:'power',a:'0',b:'-2'}),
  });
  const invalid = {z:expressions.z,center:expressions.center,constantZ:formula({op:'z',a:'7'})};
  const dateRows=raw.map(({properties:p})=>{
    assert(Number.isSafeInteger(p.ID) && /^[0-9/: AMP]+$/.test(p.Date));
    return "('"+p.ID+"','"+p.Date+"')";
  }).join(',');
  const payload=Buffer.from(JSON.stringify({arrow,expressions,invalid,dateRows,
    dates:Object.fromEntries(dates.map(part=>[part,dateFormula('Date','%m/%d/%Y %I:%M:%S %p',part)]))}));
  const native = verify(await exercise(require('../../apps/sql/native.mts').createEngine,
    require('../../apps/shared/data-tools.ts').createTools,payload),features,raw);
  const wasm = verify(await web(exercise,payload),features,raw);
  const summary={passed:true,native,web:wasm};
  fs.writeFileSync(path.join(out,'calculator17.json'),JSON.stringify(summary,null,2)+'\n');
  console.log('PASS Calculator §2.4.2 native + Wasm',summary);
})().catch(e=>{console.error(e);process.exitCode=1;});
