const {visitLocalSaveDialog}=require('../lisa-save-ui.cjs');
async function visitLocalResultFields(h) {
  const result={passed:true};
  result.saved=await visitLocalSaveDialog(h);
  return result;
}
module.exports={visitLocalResultFields};
