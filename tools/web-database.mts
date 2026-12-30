import type {AddressInfo} from 'node:net';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {bridge,endpoint} from './database-bridge.mts';
// Optional, local-only launcher. A static deployment never takes a password.
const [, ,host='127.0.0.1',port='5432',listen='4174']=process.argv;
const handle=bridge(host,port,process.argv.includes('--create-tables'));
const base=fs.existsSync(path.join(__dirname,'Web','offline.js'))?'Web':'web';
const root=path.join(__dirname,base);
const worker=fs.readFileSync(path.join(root,'offline.js'),'utf8');
const manifest=JSON.parse(worker.split('\n')[1]!.slice('const ASSETS='.length,-1));
const mime:Record<string,string>={'.html':'text/html; charset=utf-8','.js':'application/javascript','.css':'text/css',
  '.wasm':'application/wasm','.geojson':'application/geo+json','.json':'application/json','.png':'image/png'};
const app=http.createServer((req,res)=>{
  const reject=(code:number)=>{res.writeHead(code);res.end()};
  if(req.headers.host!=='127.0.0.1:'+req.socket.localPort)return reject(403);
  if(req.url===endpoint)return handle(req,res);
  if(req.method!=='GET'&&req.method!=='HEAD')return reject(405);
  let name;
  try{name=decodeURIComponent((req.url??'').split('?')[0]!.slice(1))||'index.html'}catch{return reject(400)}
  if(name!=='offline.js'&&!Object.hasOwn(manifest,name))return reject(404);
  const send=(data:Buffer|string)=>{
    res.writeHead(200,{'Content-Type':mime[path.extname(name)]||'application/octet-stream',
      'X-Content-Type-Options':'nosniff','X-Frame-Options':'DENY','Cache-Control':'no-cache'});
    res.end(data);
  };
  if(name==='offline.js')return send(worker);
  fs.readFile(path.join(root,name),(err,data)=>{
    if(err||createHash('sha256').update(data).digest('hex')!==manifest[name])return reject(500);
    send(data);
  });
});
app.listen(Number(listen),'127.0.0.1',()=>console.log('GeoDa Next · PostGIS',host,port,'http://127.0.0.1:'+(app.address() as AddressInfo).port+'/'));
