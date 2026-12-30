const {visitLisa28}=require('../multivariate-lisa-ui.cjs');
const {visitLisa29}=require('../local-join-counts-ui.cjs');
async function visit25(h){
  const multivariate=await visitLisa28(h);
  const joins=await visitLisa29(h);
  return {passed:true,multivariate,joins};
}
module.exports={visit25};
