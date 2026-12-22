// Minimal MCP stdio client, so both tools are timed over the same kind of connection.
import {spawn} from 'node:child_process'
export async function connect(command,args=[],env={}){
  const p=spawn(command,args,{stdio:['pipe','pipe','ignore'],env:{...process.env,...env}});let buf='',id=0;const wait=new Map()
  p.stdout.setEncoding('utf8');p.stdout.on('data',d=>{buf+=d;let i;while((i=buf.indexOf('\n'))>=0){const l=buf.slice(0,i).trim();buf=buf.slice(i+1);if(!l)continue;let m;try{m=JSON.parse(l)}catch{continue};if(m.id!==undefined&&wait.has(m.id)){const [y,n]=wait.get(m.id);wait.delete(m.id);m.error?n(Error(m.error.message)):y(m.result)}}})
  const request=(method,params={})=>new Promise((y,n)=>{const k=++id;wait.set(k,[y,n]);p.stdin.write(JSON.stringify({jsonrpc:'2.0',id:k,method,params})+'\n')})
  const info=await request('initialize',{protocolVersion:'2025-06-18',capabilities:{},clientInfo:{name:'bench',version:'1'}})
  p.stdin.write(JSON.stringify({jsonrpc:'2.0',method:'notifications/initialized'})+'\n')
  const stats={calls:0,ms:0,images:0}
  return {info,stats,tools:async()=>(await request('tools/list')).tools,close:()=>{p.stdin.end();setTimeout(()=>p.kill(),500).unref()},
    call:async(name,args={})=>{const t=performance.now(),r=await request('tools/call',{name,arguments:args});stats.calls++;stats.ms+=performance.now()-t;stats.images+=(r.content??[]).filter(c=>c.type==='image').length
      return {ms:performance.now()-t,error:r.isError===true,text:(r.content??[]).filter(c=>c.type==='text').map(c=>c.text).join('\n'),data:r.structuredContent,images:(r.content??[]).filter(c=>c.type==='image')}}}
}
