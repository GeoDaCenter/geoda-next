const {visitRateOptions}=require('../rate-options-ui.cjs');
const {visitPlotOptions}=require('../plot-options-ui.cjs');
const {visitEmbeddingWeights}=require('../embedding-weights-ui.cjs');
async function visitPlotAndRateOptions(h) {
  const result={passed:true};
  result.rates=await visitRateOptions(h);
  result.plots=await visitPlotOptions(h);
  result.embedding=await visitEmbeddingWeights(h);
  return result;
}
module.exports={visitPlotAndRateOptions};
