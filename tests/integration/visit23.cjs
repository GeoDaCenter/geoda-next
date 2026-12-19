const {visitMoran23}=require('./moran23-ui.cjs');
const {visitMoran24}=require('./moran24-ui.cjs');
const {visitPairs23}=require('./pairs23-ui.cjs');
const {exerciseSampling23}=require('./sampling23-ui.cjs');

async function visit23(h){
  const r={passed:true};
  r.moran=await visitMoran23(h);
  r.extended=await visitMoran24(h);
  r.pairs=await visitPairs23(h);
  await h.load('ChicagoSDOH',791);
  await h.open('pam','Clusters');
  r.sampling=await h.study(exerciseSampling23);
  r.keys=await h.selected(131);
  await h.capture('sampling');
  await h.close();
  return r;
}
module.exports={visit23};
