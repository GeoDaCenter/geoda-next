import type {IncomingMessage,ServerResponse} from 'node:http';
import {readDatabase} from '../apps/shared/database-reader.mts';
import {server} from '../apps/shared/database-input.ts';
import * as DatabaseWriter from '../apps/shared/database-writer.mts';
const endpoint='/geoda-database';

function bridge(host:string,port:string,create=false){
  const issue=server(host,port);
  if(issue)throw Error(issue);
  let busy=false;
  return async function handle(req:IncomingMessage,res:ServerResponse){
    const address='127.0.0.1:'+req.socket.localPort;
    const reply=(code:number,data:unknown={})=>{
      res.writeHead(code,{'Cache-Control':'no-store','Content-Type':'application/json','X-Content-Type-Options':'nosniff'});
      res.end(JSON.stringify(data));
    };
    if(req.headers.host!==address||req.url!==endpoint||req.headers['x-geoda-source']!=='1')return reply(403);
    if(req.method==='GET')return reply(200,{host,port,...(create&&{create:true})});
    if(req.method!=='POST'||req.headers.origin!=='http://'+address||req.headers['content-type']!=='application/json')
      return reply(403);
    if(busy)return reply(409);
    busy=true;
    try{
      const write=req.headers['x-geoda-create']==='1';
      if(write&&!create)return reply(403);
      const parts=[];
      let bytes=0;
      for await(const chunk of req){
        bytes+=chunk.length;
        if(bytes>(write?33*1024*1024:16384))return reply(413);
        parts.push(chunk);
      }
      const input=JSON.parse(Buffer.concat(parts).toString());
      const action=write?DatabaseWriter.createTable:readDatabase;
      reply(200,await action(input,{host,port,create}));
    }catch{reply(400)}
    finally{busy=false}
  };
}
export {bridge,endpoint};
