const {visitLisa26}=require('./lisa26-ui.cjs');
const {visitLisa27}=require('./lisa27-ui.cjs');
async function visit24(h){
  const local=await visitLisa26(h);
  const extensions=await visitLisa27(h);
  return {passed:true,local,extensions};
}
module.exports={visit24};
