const {visitLegendExport}=require('../map-export-ui.cjs');
async function visitMapImageExport(h){
  const map=await visitLegendExport(h);
  return {passed:true,map};
}
module.exports={visitMapImageExport};
