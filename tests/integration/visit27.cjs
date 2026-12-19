const {visitComponents32}=require('./component32-ui.cjs');
const {visitTable32}=require('./table32-ui.cjs');

async function visit27(h) {
  const table=await visitTable32(h);
  const components=await visitComponents32(h);
  return {passed:true,table,components};
}
module.exports={visit27};
