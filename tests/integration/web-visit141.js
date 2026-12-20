import {exercise} from './web-textbook.js';
import {visit141} from './visit141.cjs';
import {repeatLesson} from './lesson-session.cjs';
import {workspaceExercise} from './workspace-automation.cjs';
import {allTools} from '../../apps/shared/mapCommands.mjs';
import {calls,validate} from './map-automation.cjs';

exercise(async h=>{
  const host=document.modelContext;
  const tools=await host.getTools();
  const states=[];
  for(const spec of allTools)if(!tools.some(t=>t.name===spec.name))throw Error('Missing WebMCP '+spec.name);
  const invoke=async(name,args)=>{
    const tool=tools.find(t=>t.name===name);
    if(!tool)throw Error('Missing WebMCP '+name);
    const raw=await host.executeTool(tool,args);
    const reply=typeof raw==='string'?JSON.parse(raw):raw;
    if(reply?.isError)throw Error(reply.content[0].text);
    if(!reply?.structuredContent)throw Error('Bad reply '+JSON.stringify(reply).slice(0,400));
    if(reply.content?.[0]?.type==='image'){
      const data=reply.content[0].data;
      return {...reply.structuredContent,png:data.startsWith('iVBORw0KGgo')&&data.length>10000};
    }
    return reply.structuredContent;
  };
  if(GEODA_LISA_MAP==='rates')return require('./lisa-pair.cjs').ratesExercise(h,invoke);
  if(GEODA_LISA_MAP==='pair')return require('./lisa-pair.cjs').pairedExercise(h,invoke);
  if(GEODA_LISA_MAP==='scope')return require('./lisa-map.cjs').scopeExercise(h,invoke);
  if(GEODA_LISA_MAP==='conditional')return require('./lisa-map.cjs').conditionalExercise(h,invoke);
  if(GEODA_LISA_MAP)return require('./lisa-map.cjs').lisaExercise(h,invoke);
  for(const [name,args] of calls)states.push(await invoke(name,args));
  validate(states);
  const workspace=await workspaceExercise(h,invoke,GEODA_TEST_TILES);
  if(GEODA_LESSON_CYCLES)workspace.session=await repeatLesson(h,invoke,GEODA_LESSON_CYCLES,
    lessonProgress=>fetch(location.pathname,{method:'POST',body:JSON.stringify({lessonProgress})}),GEODA_RAPID?125:1000);
  return {...await visit141(h,GEODA_TEST_TILES?['positron','liberty','bright','dark']:[]),workspace};
});
