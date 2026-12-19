const {visitMoves33}=require('./moves33-ui.cjs');
const {visitInference34}=require('./inference34-ui.cjs');
async function visit34(h) {
  const result={passed:true};
  result.moves=await visitMoves33(h);
  result.inference=await visitInference34(h);
  return result;
}
module.exports={visit34};
