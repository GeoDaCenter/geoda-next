// Vol II §4.2. Inspect the actual distribution used by two frozen C++ fits.
const assert=require('node:assert/strict');
const ref=require('../reference/forces71-legacy.json');
const {localAnalysis}=require('./local-analysis.cjs');
const {hash}=require('./italy-banks.cjs');
const {check,write}=localAnalysis(process.argv[2],'ItalyBanks',ref);
const [base,alt]=ref.cases;
const spec=(c,options)=>({model:'cluster_tool',method:'tsne',x:c.x,options:{...c.options,legacyVp:true,inspect:c.slot,...options}});
const result=check('information90',{base:spec(base),alt:spec(alt),kd:spec(base,{legacyVp:false,inspect:205,iterations:300})});
const cases={};
for(const [label,{points,inspection:{conditional,slot}}] of Object.entries(result)){
  const digest=hash(Buffer.from(new Float64Array(points.flat()).buffer));
  if(label!=='kd')assert.equal(digest,(label==='base'?base:alt).hash);
  for(const profile of [conditional.input,conditional.gaussian]){
    assert(profile.rows.every(([j,d,p])=>slot!==j&&d>=0&&p>=0));
    assert(Math.abs(profile.rows.reduce((sum,row)=>sum+row[2],0)-1)<1e-12);
    assert(Math.abs(Math.log(profile.effective/conditional.target))<1e-5);
  }
  cases[label]={slot,digest,...conditional};
}
write('information90',{cases,fields:base.x,fixture:ref.fixture,
  chapter:'https://lanselin.github.io/introbook_vol2/basics-of-information-theory.html'});
