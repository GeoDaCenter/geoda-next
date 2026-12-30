import service from '../shared/sql-service.ts';
import {createEngine} from '../sql/native.mts';
import {project} from './project.mts';
import {errorMessage} from '../shared/errorMessage.ts';
import {isRecord} from '../shared/guards.ts';

const sql=service(createEngine,reply=>process.send?.(reply));
process.on('message', async (message:unknown)=>{
  if(!isRecord(message)||message.op!=='project')return sql(message);
  try{
    const {source,target,save,views,expected}=message;
    if(typeof source!=='string'||typeof target!=='string'||typeof save!=='boolean'||
        expected!=null&&typeof expected!=='string')throw Error('Invalid project request.');
    const result=save?await project({source,target,save,views,expected:expected??null}):await project({source,target});
    process.send?.({result});
  }catch(error){process.send?.({error:errorMessage(error)})}
});
process.on('disconnect',()=>process.exit());
