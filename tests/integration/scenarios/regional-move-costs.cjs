const {visitMoves33}=require('../region-moves-ui.cjs');
const {visitInference34}=require('../moran-inference-ui.cjs');
async function visit34(h) {
  const result={passed:true};
  result.moves=await visitMoves33(h);
  result.inference=await visitInference34(h);
  return result;
}
module.exports={visit34};
