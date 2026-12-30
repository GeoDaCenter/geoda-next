const {visitMap33}=require('../map-export-ui.cjs');
async function visit33(h){
  const map=await visitMap33(h);
  return {passed:true,map};
}
module.exports={visit33};
