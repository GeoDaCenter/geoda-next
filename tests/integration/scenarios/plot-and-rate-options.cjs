const {visitRates32}=require('../rate-options-ui.cjs');
const {visitPlots32}=require('../plot-options-ui.cjs');
const {visitEmbedding32}=require('../embedding-weights-ui.cjs');
async function visit30(h) {
  const result={passed:true};
  result.rates=await visitRates32(h);
  result.plots=await visitPlots32(h);
  result.embedding=await visitEmbedding32(h);
  return result;
}
module.exports={visit30};
