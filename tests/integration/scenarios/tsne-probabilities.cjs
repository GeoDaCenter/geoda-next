const {exercise71}=require('./tsne-forces.cjs');

async function visit90(h){
  await h.load('ItalyBanks',261);
  await h.open('tsne','Clusters');
  const r={passed:true};
  for(const [task,n] of [['entropy',8],['gaussian',27],['pair',2]]){
    r[task]=await h.study(exercise71,task);
    r[task].keys=await h.selected(n);
    if(task!=='pair')await h.capture(task);
  }
  await h.close();
  return r;
}
module.exports={visit90};
