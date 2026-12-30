// Validate both orders by physically reversing the records and refitting.
const assert=require('node:assert/strict');
const ref=require('../reference/density30-legacy.json');
const {localAnalysis}=require('./local-analysis.cjs');
const {geo}=require('./italy-banks.cjs');
const api=localAnalysis(process.argv[2],'ItalyBanks',{fixture:ref.sha256,revision:ref.revision});
const specs={};
for(const name of ['default','fifty','border']){
  const {minPts,radius}=ref.cases[name];
  specs[name]={model:'cluster_tool',method:'density30',x:['XKM','YKM'],options:{method:'dbscan',minPts,radius}};
}
const normal=api.check('borders94',specs);
const layer=JSON.parse(geo);
layer.features.reverse();
api.open(Buffer.from(JSON.stringify(layer)),'geojson');
const reverse=api.check('backwards94',specs);
const cases={};
for(const [name,r] of Object.entries(normal)){
  const {values,metrics,borders}=r;
  assert.deepEqual(values,ref.cases[name].dbscan);
  const rev=reverse[name].values.slice().reverse();
  const labels=[0];
  for(const [i,[first,last]] of borders.seeds.entries()){
    assert(rev[first]>0&&rev[first]===rev[last]);
    assert.equal(labels[rev[first]],undefined);
    labels[rev[first]]=i+1;
  }
  const changed=values.slice();
  for(const c of borders.conflicts)changed[c.slot]=c.reverse;
  assert.deepEqual(changed,rev.map(k=>labels[k]));
  cases[name]={values,metrics,borders,rev};
}
api.write('borders94',{fixture:ref.sha256,cases,
  chapter:'https://lanselin.github.io/introbook_vol1/dbscan.html#border-points-and-minimum-points'});
