const {visitSpatialPca}=require('../spatial-pca-ui.cjs');
const {visitTableRates}=require('../table-rates-ui.cjs');

async function visitLocalGearyTable(h) {
  const table=await visitTableRates(h);
  const components=await visitSpatialPca(h);
  return {passed:true,table,components};
}
module.exports={visitLocalGearyTable};
