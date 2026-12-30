const {visitMoranScatterPlot}=require('../moran-scatter-plot-ui.cjs');
const {visitMultivariateMoran}=require('../multivariate-moran-ui.cjs');
const {visitDistancePlots}=require('../distance-plots-ui.cjs');
const {exerciseCorrelogramSampling}=require('../correlogram-sampling-ui.cjs');

async function visitGlobalSpatialStatistics(h){
  const r={passed:true};
  r.moran=await visitMoranScatterPlot(h);
  r.extended=await visitMultivariateMoran(h);
  r.pairs=await visitDistancePlots(h);
  await h.load('ChicagoSDOH',791);
  await h.open('pam','Clusters');
  r.sampling=await h.study(exerciseCorrelogramSampling);
  r.keys=await h.selected(131);
  await h.capture('sampling');
  await h.close();
  return r;
}
module.exports={visitGlobalSpatialStatistics};
