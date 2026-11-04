import { createServer } from 'node:http'
import { personnelRequest } from './personnel.mjs'
const env=process.env
createServer(async(req,res)=>{
 if(req.url==='/health'&&req.method==='GET'){res.writeHead(200);res.end('ok');return}
 try{
  let size=0;const chunks=[]
  for await(const chunk of req){size+=chunk.length;if(size>8192){res.writeHead(413);res.end();return}chunks.push(chunk)}
  const response=await personnelRequest(new Request(env.APP_ORIGIN+req.url,{method:req.method,headers:req.headers,body:['GET','HEAD'].includes(req.method)?undefined:Buffer.concat(chunks)}),env)
  res.writeHead(response.status,Object.fromEntries(response.headers));res.end(Buffer.from(await response.arrayBuffer()))
 }catch{res.writeHead(503,{'cache-control':'no-store'});res.end('{"error":"Operación no confirmada."}')}
}).listen(8081,'0.0.0.0') // isolated Docker network; no host binding
