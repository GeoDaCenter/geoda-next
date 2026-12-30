const {visitSpaceTimeWeights}=require('../space-time-weights-ui.cjs');
const {visitArizonaRegionEditor}=require('../arizona-regions-ui.cjs');
async function visitArizonaRegions(h) {
  const result={passed:true};
  result.weights=await visitSpaceTimeWeights(h);
  result.arizona=await visitArizonaRegionEditor(h);
  return result;
}
module.exports={visitArizonaRegions};
