const {visitLocalMoran}=require('../local-moran-ui.cjs');
const {visitLocalStatistics}=require('../local-statistics-ui.cjs');
async function visitLocalSpatialStatistics(h){
  const local=await visitLocalMoran(h);
  const extensions=await visitLocalStatistics(h);
  return {passed:true,local,extensions};
}
module.exports={visitLocalSpatialStatistics};
