const {visitMoran23}=require('../moran-scatter-plot-ui.cjs');
const {visitMoran24}=require('../multivariate-moran-ui.cjs');
const {visitPairs23}=require('../distance-plots-ui.cjs');
const {exerciseSampling23}=require('../correlogram-sampling-ui.cjs');

async function visit23(h){
  const r={passed:true};
  r.moran=await visitMoran23(h);
  r.extended=await visitMoran24(h);
  r.pairs=await visitPairs23(h);
  await h.load('ChicagoSDOH',791);
  await h.open('pam','Clusters');
  r.sampling=await h.study(exerciseSampling23);
  r.keys=await h.selected(131);
  await h.capture('sampling');
  await h.close();
  return r;
}
module.exports={visit23};
