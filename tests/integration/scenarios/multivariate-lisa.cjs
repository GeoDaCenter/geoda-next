const {visitMultivariateLocalMaps}=require('../multivariate-lisa-ui.cjs');
const {visitJoinCountMaps}=require('../local-join-counts-ui.cjs');
async function visitMultivariateLisa(h){
  const multivariate=await visitMultivariateLocalMaps(h);
  const joins=await visitJoinCountMaps(h);
  return {passed:true,multivariate,joins};
}
module.exports={visitMultivariateLisa};
