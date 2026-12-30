const {visitSpatialRegimes}=require('../spatial-regimes-ui.cjs');
const {visitCarjackingsTimeline}=require('../carjackings-time-ui.cjs');
async function visitCarjackingsTimeSeries(h){
  const spatial=await visitSpatialRegimes(h);
  const cars=await visitCarjackingsTimeline(h);
  return {passed:true,spatial,cars};
}
module.exports={visitCarjackingsTimeSeries};
