const {visitWeights32}=require('../space-time-weights-ui.cjs');
const {visitArizona33}=require('../arizona-regions-ui.cjs');
async function visit32(h) {
  const result={passed:true};
  result.weights=await visitWeights32(h);
  result.arizona=await visitArizona33(h);
  return result;
}
module.exports={visit32};
