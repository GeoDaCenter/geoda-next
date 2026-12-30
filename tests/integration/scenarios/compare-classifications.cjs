const {visitUniqueValues}=require('../unique-values-ui.cjs');
const {visitMapComparison}=require('../compare-classifications-ui.cjs');
async function visitCompareClassifications(h) {
  const result={passed:true};
  result.unique=await visitUniqueValues(h);
  result.compare=await visitMapComparison(h);
  return result;
}
module.exports={visitCompareClassifications};
