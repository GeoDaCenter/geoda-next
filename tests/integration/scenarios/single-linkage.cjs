const {visitSingleLinkageExample}=require('../single-linkage-ui.cjs');
async function visitSingleLinkage(h) {
  const result={passed:true};
  result.seven=await visitSingleLinkageExample(h);
  return result;
}
module.exports={visitSingleLinkage};
