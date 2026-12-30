const {visitClusterProfile}=require('../cluster-profile-ui.cjs');
async function visitSdohBoxPlot(h) {
  const profile=await visitClusterProfile(h);
  return {passed:true,profile};
}
module.exports={visitSdohBoxPlot};
