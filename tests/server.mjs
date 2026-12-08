import http from 'node:http';
import path from 'node:path';
import {stat,readFile} from 'node:fs/promises';
const dir=path.resolve('out'),prefix='/freetoolbox';
const types={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.svg':'image/svg+xml','.txt':'text/plain; charset=utf-8','.xml':'text/xml; charset=utf-8','.json':'application/json; charset=utf-8'};
http.createServer(async (q,s)=>{
 try{
  const u=decodeURIComponent(new URL(q.url,'http://localhost').pathname);
  if(u===prefix){s.writeHead(308,{Location:prefix+'/'}).end();return}
  if(!u.startsWith(prefix+'/')){s.writeHead(404).end();return}
  let f=path.resolve(dir,'.'+u.slice(prefix.length));
  if(f!==dir&&!f.startsWith(dir+path.sep)){s.writeHead(403).end();return}
  if((await stat(f)).isDirectory()) f=path.join(f,'index.html');
  s.writeHead(200,{'Content-Type':types[path.extname(f)]||'application/octet-stream'}).end(await readFile(f));
 }catch{s.writeHead(404).end('Not found')}
}).listen(8765,'127.0.0.1',()=>console.log('FreeToolBox preview on http://127.0.0.1:8765/freetoolbox/'));
