// I §§4.2, 16.4. Compute the raw lags and box map with the exact
// neighborhood used in the existing Local Moran experiment.
const assert=require('node:assert/strict');
const {localAnalysis}=require('./local-analysis.cjs');
const ref=require('../reference/lisa26-legacy.json');
const {check,run,rows,write}=localAnalysis(process.argv[2],'Oaxaca',ref);
const spec=(method,name='',field='p_PHA10')=>({model:'weights22',options:{name,action:'lisaBox',params:{field,method}}});
const cases=check('inspect86',{queen:spec('box15'),wide:spec('box30'),rook:spec('box15','@rook')});
const x=rows.map(r=>r.p_PHA10);
const mean=x.reduce((a,b)=>a+b)/x.length;
const sd=Math.sqrt(x.reduce((s,v)=>s+(v-mean)**2,0)/(x.length-1));
assert(Math.abs(mean-53.4)<.05);
const cls=c=>c.theme.legend.map(l=>l.count);
assert.deepEqual(cls(cases.queen),[0,142,143,143,142,0]);
assert.deepEqual(cases.queen.classes,cases.wide.classes);
assert.deepEqual(cases.queen.lag,cases.wide.lag);
const legacy=ref.cases['99999'];
let error=0;
for(const [i,v] of cases.queen.lag.entries()){
  error=Math.max(error,Math.abs((v-mean)/sd-legacy.lag[i]));
}
assert(error<1e-12);
for(const wrong of [spec('unknown'),spec('box15','x'),spec('box30','','nonsense')])assert.throws(()=>run(wrong));
for(const c of Object.values(cases)){
  c.cuts=c.theme.breaks;delete c.theme;
}
write('inspect86',{fixture:ref.fixture,cases,error,rejected:3});
