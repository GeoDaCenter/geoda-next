const {visitWeightOperations}=require('../weights-operations-ui.cjs');
async function visitWeightsOperations(h){
  const weights=await visitWeightOperations(h);
  return {passed:true,weights};
}
module.exports={visitWeightsOperations};
