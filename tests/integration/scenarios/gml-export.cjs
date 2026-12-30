const {visitTableData}=require('../table-data-ui.cjs');
async function visitGmlExport(h) {
  const result={passed:true};
  result.data=await visitTableData(h);
  return result;
}
module.exports={visitGmlExport};
