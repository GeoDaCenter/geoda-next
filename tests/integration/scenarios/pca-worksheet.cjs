const {visitWeightlab35}=require('../weights-preview-ui.cjs');
const {visitLoading35}=require('../pca-report-ui.cjs');
async function visit38(h) {
  const result={passed:true};
  result.weightlab=await visitWeightlab35(h);
  result.loading=await visitLoading35(h);
  return result;
}
module.exports={visit38};
