const {visitCharts40}=require('../chart-variables-ui.cjs');
async function visit40(h) {
  const result={passed:true};
  result.charts=await visitCharts40(h);
  return result;
}
module.exports={visit40};
