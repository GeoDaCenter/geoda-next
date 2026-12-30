const {visitUnique34}=require('../unique-values-ui.cjs');
const {visitCompare34}=require('../compare-classifications-ui.cjs');
async function visit36(h) {
  const result={passed:true};
  result.unique=await visitUnique34(h);
  result.compare=await visitCompare34(h);
  return result;
}
module.exports={visit36};
