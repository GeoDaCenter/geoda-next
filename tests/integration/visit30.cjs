const {visitRates32}=require('./rates32-ui.cjs');
const {visitPlots32}=require('./plots32-ui.cjs');
const {visitEmbedding32}=require('./embedding32-ui.cjs');
async function visit30(h) {
  const result={passed:true};
  result.rates=await visitRates32(h);
  result.plots=await visitPlots32(h);
  result.embedding=await visitEmbedding32(h);
  return result;
}
module.exports={visit30};
