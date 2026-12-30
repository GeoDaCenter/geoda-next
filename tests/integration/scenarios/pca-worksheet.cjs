const {visitWeightsPreview}=require('../weights-preview-ui.cjs');
const {visitPcaReport}=require('../pca-report-ui.cjs');
async function visitPcaWorksheet(h) {
  const result={passed:true};
  result.weightlab=await visitWeightsPreview(h);
  result.loading=await visitPcaReport(h);
  return result;
}
module.exports={visitPcaWorksheet};
