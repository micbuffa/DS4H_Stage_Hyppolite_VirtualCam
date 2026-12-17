import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { dirname, extname, resolve, sep } from 'node:path';
import { fileURLToPath, URL } from 'node:url';
const root=resolve(dirname(fileURLToPath(import.meta.url)),'../../docs');
const prefix='/DS4H_Stage_Hyppolite_VirtualCam/';
createServer(async(request,response)=>{
  try{
    const url=new URL(request.url,'http://127.0.0.1');
    if(!url.pathname.startsWith(prefix)){response.writeHead(404).end();return;}
    const relative=decodeURIComponent(url.pathname.slice(prefix.length))||'index.html';
    const path=resolve(root,relative);
    if(!path.startsWith(root+sep)){response.writeHead(403).end();return;}
    const mime={'.html':'text/html','.js':'application/javascript','.css':'text/css','.json':'application/json','.png':'image/png','.svg':'image/svg+xml'};
    const data=await readFile(path);
    response.writeHead(200,{'Content-Type':mime[extname(path)]??'application/octet-stream'});
    response.end(data);
  }catch{response.writeHead(404).end();}
}).listen(5198,'127.0.0.1');
