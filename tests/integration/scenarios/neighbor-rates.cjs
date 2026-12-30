const {visitNeighborSelection}=require('../neighbor-selection-ui.cjs');
async function visitNeighborRates(h) {
  const result={passed:true};
  result.neighbors=await visitNeighborSelection(h);
  return result;
}
module.exports={visitNeighborRates};
