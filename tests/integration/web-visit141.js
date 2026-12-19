import {exercise} from './web-textbook.js';
import {visit141} from './visit141.cjs';
import {calls,validate} from './map-automation.cjs';

exercise(async h=>{
  const host=document.modelContext;
  const tools=await host.getTools();
  const states=[];
  for(const [name,args] of calls){
    const tool=tools.find(t=>t.name===name);
    if(!tool)throw Error('Missing WebMCP '+name);
    const raw=await host.executeTool(tool,args);
    const reply=typeof raw==='string'?JSON.parse(raw):raw;
    if(!reply?.structuredContent)throw Error('Bad reply '+JSON.stringify(reply).slice(0,400));
    states.push(reply.structuredContent);
  }
  validate(states);
  return visit141(h,GEODA_TEST_TILES?['positron','liberty','bright','dark']:[]);
});
