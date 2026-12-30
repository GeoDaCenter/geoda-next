const {selectMapAxes}=require('./thematic-maps.cjs');
const {visitWeightsManager}=require('../weights-manager-ui.cjs');
const {visitDistanceWeights}=require('../distance-weights.cjs');
const {visitAdvancedWeights}=require('../advanced-weights.cjs');
const {exerciseZoning,exerciseMaxp}=require('../zoning-ui.cjs');

const {exerciseClusterValidation}=require('../cluster-validation-ui.cjs');
async function visitWeightsAndZoning(h){
  const r={passed:true};
  r.weights=await visitWeightsManager(h);
  r.distance=await visitDistanceWeights(h);
  r.advanced=await visitAdvancedWeights(h);
  await h.load('Ceara',184);
  await h.toolbar(selectMapAxes);
  for(const [kind,exercise,n] of [['azp',exerciseZoning,95],['maxp',exerciseMaxp,59],['validity22',exerciseClusterValidation,11]]){
    await h.open(kind,'Clusters');
    const test=await h.study(exercise);
    r[kind]={...test,keys:await h.selected(n)};
    await h.capture(kind==='validity22'?'validity':kind);
    await h.close();
  }
  return r;
}
module.exports={visitWeightsAndZoning};
