const {visitBase36}=require('./base36-ui.cjs');
const {visitViz36}=require('./viz36-ui.cjs');
const {visitShuffle39}=require('./shuffle39-ui.cjs');
async function visit39(h) {
  const result={passed:true};
  result.base=await visitBase36(h);
  result.viz=await visitViz36(h);
  result.shuffle=await visitShuffle39(h);
  return result;
}
module.exports={visit39};
