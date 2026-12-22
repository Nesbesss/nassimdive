// Serves the two test pages on localhost and keeps what the page itself measured.
import {createServer} from 'node:http'
import {readFileSync} from 'node:fs'
const results=new Map()
export const serve=(port=0)=>new Promise(done=>{
  const s=createServer((q,r)=>{
    const u=new URL(q.url,'http://x')
    if(q.method==='POST'){let b='';q.on('data',d=>b+=d);q.on('end',()=>{const d=JSON.parse(b);results.set(d.run,{...d,received:Date.now()});r.end('ok')});return}
    if(u.pathname==='/result'){r.setHeader('content-type','application/json');r.end(JSON.stringify(results.get(u.searchParams.get('run'))??null));return}
    const f={'/dispatch':'dispatch.html','/aim':'aim.html'}[u.pathname]
    if(!f){r.statusCode=404;r.end();return}
    r.setHeader('content-type','text/html');r.setHeader('cache-control','no-store');r.end(readFileSync(new URL(f,import.meta.url)))
  }).listen(port,'127.0.0.1',()=>done({port:s.address().port,results,close:()=>{s.closeAllConnections();s.close()}}))
})
if(process.argv[1]===new URL(import.meta.url).pathname) serve(Number(process.argv[2]??8787)).then(s=>console.log('http://127.0.0.1:'+s.port))
