const {visitLisa26}=require('../local-moran-ui.cjs');
const {visitLisa27}=require('../local-statistics-ui.cjs');
async function visit24(h){
  const local=await visitLisa26(h);
  const extensions=await visitLisa27(h);
  return {passed:true,local,extensions};
}
module.exports={visit24};
