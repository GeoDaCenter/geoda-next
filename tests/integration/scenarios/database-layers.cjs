const {visitDatabaseLayerDialog}=require('../database-layers-ui.cjs');
async function visitDatabaseLayers(h) {
  const database=await visitDatabaseLayerDialog(h);
  return {passed:true,database};
}
module.exports={visitDatabaseLayers};
