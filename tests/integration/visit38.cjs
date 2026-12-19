const {visitWeightlab35}=require('./weightlab35-ui.cjs');
const {visitLoading35}=require('./loading35-ui.cjs');
async function visit38(h) {
  const result={passed:true};
  result.weightlab=await visitWeightlab35(h);
  result.loading=await visitLoading35(h);
  return result;
}
module.exports={visit38};
