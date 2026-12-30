const {visitChartVariablesDialog}=require('../chart-variables-ui.cjs');
async function visitChartVariables(h) {
  const result={passed:true};
  result.charts=await visitChartVariablesDialog(h);
  return result;
}
module.exports={visitChartVariables};
