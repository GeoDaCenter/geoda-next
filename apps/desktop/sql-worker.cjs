const service = require('../shared/sql-service.cjs');
const {createEngine} = require('../sql/native.cjs');
const sql=service(createEngine, result=>process.send(result));
process.on('message', async message=>{
  if(message.op!=='project')return sql(message);
  try{process.send({result:await require('./project.cjs').project(message)})}
  catch(e){process.send({error:e.message})}
});
process.on('disconnect', () => process.exit());
