const {visitBase36}=require('../basemap-ui.cjs');
const {visitViz36}=require('../mds-visualization-ui.cjs');
const {visitShuffle39}=require('../grid-shuffle-ui.cjs');
async function visit39(h) {
  const result={passed:true};
  result.base=await visitBase36(h);
  result.viz=await visitViz36(h);
  result.shuffle=await visitShuffle39(h);
  return result;
}
module.exports={visit39};
