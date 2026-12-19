const {visitWeights32}=require('./weights32-ui.cjs');
const {visitArizona33}=require('./arizona33-ui.cjs');
async function visit32(h) {
  const result={passed:true};
  result.weights=await visitWeights32(h);
  result.arizona=await visitArizona33(h);
  return result;
}
module.exports={visit32};
