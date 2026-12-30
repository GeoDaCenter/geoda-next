const {visitComponents32}=require('../spatial-pca-ui.cjs');
const {visitTable32}=require('../table-rates-ui.cjs');

async function visit27(h) {
  const table=await visitTable32(h);
  const components=await visitComponents32(h);
  return {passed:true,table,components};
}
module.exports={visit27};
