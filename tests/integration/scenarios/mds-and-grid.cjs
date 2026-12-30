const {visitBasemapSettings}=require('../basemap-ui.cjs');
const {visitMdsVisualization}=require('../mds-visualization-ui.cjs');
const {visitGridShuffle}=require('../grid-shuffle-ui.cjs');
async function visitMdsAndGrid(h) {
  const result={passed:true};
  result.base=await visitBasemapSettings(h);
  result.viz=await visitMdsVisualization(h);
  result.shuffle=await visitGridShuffle(h);
  return result;
}
module.exports={visitMdsAndGrid};
