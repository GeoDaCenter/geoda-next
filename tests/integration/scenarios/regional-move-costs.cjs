const {visitRegionMoves}=require('../region-moves-ui.cjs');
const {visitMoranInference}=require('../moran-inference-ui.cjs');
async function visitRegionalMoveCosts(h) {
  const result={passed:true};
  result.moves=await visitRegionMoves(h);
  result.inference=await visitMoranInference(h);
  return result;
}
module.exports={visitRegionalMoveCosts};
