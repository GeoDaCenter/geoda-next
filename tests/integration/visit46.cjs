const {visitLisa46}=require('./lisa46-ui.cjs');
async function visit46(h) {
  const result={passed:true};
  result.local=await visitLisa46(h);
  return result;
}
module.exports={visit46};
