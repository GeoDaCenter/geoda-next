const classicSamples=require('./classic-samples.json');
const samples=require('./samples.json');

// Keep the twelve catalog entries first, followed by the other bundled exercises.
const practiceSamples=Object.fromEntries(
  Object.entries(samples).filter(([id])=>!Object.hasOwn(classicSamples,id))
    .map(([id,label])=>[id,id==='Chicago'?'Chicago · Median income':label])
);
module.exports={classicSamples,practiceSamples};
