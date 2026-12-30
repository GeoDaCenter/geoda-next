import classicSamples from './classic-samples.json' with {type:'json'};
import samples from './samples.json' with {type:'json'};

// Keep the twelve catalog entries first, followed by the other bundled exercises.
const practiceSamples=Object.fromEntries(
  Object.entries(samples).filter(([id])=>!Object.hasOwn(classicSamples,id))
    .map(([id,label])=>[id,id==='Chicago'?'Chicago · Median income':label])
);
export {classicSamples,practiceSamples};
