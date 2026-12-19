const {visitSpatial43}=require('./spatial43-ui.cjs');
const {visitCars43}=require('./cars43-ui.cjs');
async function visit43(h){
  const spatial=await visitSpatial43(h);
  const cars=await visitCars43(h);
  return {passed:true,spatial,cars};
}
module.exports={visit43};
