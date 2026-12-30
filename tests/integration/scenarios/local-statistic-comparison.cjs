const {visitLocalComparison}=require('../local-comparison-ui.cjs');
async function visitLocalStatisticComparison(h) {
  const result={passed:true};
  result.local=await visitLocalComparison(h);
  return result;
}
module.exports={visitLocalStatisticComparison};
