const {axes19}=require('./visit19.cjs');
const {visitWeights22}=require('./weights22-ui.cjs');
const {visitDistance22}=require('./distance22.cjs');
const {visitAdvanced22}=require('./advanced22.cjs');
const {exerciseZoning22,exerciseMaxp22}=require('./zoning22-ui.cjs');

const {exerciseValidity22}=require('./validity22-ui.cjs');
async function visit22(h){
  const r={passed:true};
  r.weights=await visitWeights22(h);
  r.distance=await visitDistance22(h);
  r.advanced=await visitAdvanced22(h);
  await h.load('Ceara',184);
  await h.toolbar(axes19);
  for(const [kind,exercise,n] of [['azp',exerciseZoning22,95],['maxp',exerciseMaxp22,59],['validity22',exerciseValidity22,11]]){
    await h.open(kind,'Clusters');
    const test=await h.study(exercise);
    r[kind]={...test,keys:await h.selected(n)};
    await h.capture(kind==='validity22'?'validity':kind);
    await h.close();
  }
  return r;
}
module.exports={visit22};
