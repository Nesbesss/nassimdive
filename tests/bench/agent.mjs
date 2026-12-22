// The same model and the same prompt, once with each tool. Needs the claude CLI.
// LOG=<prefix> saves the transcripts, SKILL=<file> gives the model that skill.
// node tests/bench/agent.mjs <chrome pid> <window> <out.json> <nassimdive,cua> <rounds> [model] [effort]
import {spawn} from 'node:child_process'
import {appendFileSync,writeFileSync,existsSync,readFileSync,mkdtempSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {fileURLToPath} from 'node:url'
import {serve} from './server.mjs'
import {nassimdive} from './drivers.mjs'
const [,,pid,win,out,tools,rounds='2',model='claude-sonnet-5-6',effort='low']=process.argv,root=fileURLToPath(new URL('../..',import.meta.url))
const {port,results}=await serve(),url='http://127.0.0.1:'+port,nap=ms=>new Promise(r=>setTimeout(r,ms)),rows=existsSync(out)?JSON.parse(readFileSync(out,'utf8')):[],dir=mkdtempSync(join(tmpdir(),'nassimdive-agent-'))
const servers={nassimdive:{command:process.execPath,args:[join(root,'scripts/mcp.mjs')]},cua:{command:'cua-driver',args:['mcp']}}
const prompt=`The Google Chrome window titled "Dispatch Bench" (pid ${pid}, window id ${win}) is already open and in front. Work only in that window and do all of this:
1. Fill in the new job: customer name Amina Verhoeven, contact email amina@example.com, phone number 020-123-4567, street address Keizersgracht 12, city Amsterdam, reference JOB-7781.
2. Set priority to Urgent, region to West and vehicle to Truck.
3. Tick fragile goods, signature required and insured.
4. Press Save job and make sure the page says "Job saved".
5. Approve ticket T-204 and ticket T-101. Leave T-317 alone.
6. Press Start map, then click the moving red (#ff2d55) circle on the live map 4 times. It jumps to a new place after every hit.
You may control the screen, and nobody else is using it. Work as fast as you can. Reply with one short line when done.`
for(let i=0;i<+rounds;i++)for(const tool of tools.split(',')){
  const run='agent-'+tool+i+'-'+Date.now()%1e6,s=await nassimdive(root,+win);await s.goto(url+'/dispatch?run='+run+'&seed='+(200+i));await s.stop();await nap(400)
  const conf=join(dir,tool+'.json');writeFileSync(conf,JSON.stringify({mcpServers:{desk:servers[tool]}}))
  const t=performance.now(),started=Date.now();let calls=0,images=0,final='',usage,cost,turns,buf='';const names={}
  await new Promise(done=>{const p=spawn('claude',['-p',prompt,'--model',model,'--effort',effort,'--mcp-config',conf,'--strict-mcp-config','--tools','','--allowedTools','mcp__desk','--output-format','stream-json','--verbose','--no-session-persistence','--max-turns','80',...(process.env.SKILL?['--append-system-prompt',readFileSync(process.env.SKILL,'utf8')]:[])],{cwd:dir,stdio:['ignore','pipe','inherit']})
    const kill=setTimeout(()=>{final='TIMEOUT';p.kill()},240000)
    p.stdout.on('data',d=>{buf+=d;let k;while((k=buf.indexOf('\n'))>=0){let m;try{m=JSON.parse(buf.slice(0,k))}catch{};if(process.env.LOG)appendFileSync(process.env.LOG+'-'+run+'.jsonl',JSON.stringify({at:Math.round(performance.now()-t),m})+'\n');buf=buf.slice(k+1);for(const c of Array.isArray(m?.message?.content)?m.message.content:[]){if(c.type==='tool_use'){calls++;names[c.name]=(names[c.name]??0)+1};if(c.type==='tool_result'&&Array.isArray(c.content))images+=c.content.filter(x=>x.type==='image').length}
      if(m?.type==='result'){final||=String(m.result).slice(0,200);usage=m.usage;cost=m.total_cost_usd;turns=m.num_turns}}})
    p.on('close',()=>{clearTimeout(kill);done()})})
  const wall=performance.now()-t;await nap(200);const p=results.get(run),log=p?.log??[]
  const row={tool,skill:!!process.env.SKILL,i,model,effort,wallMs:Math.round(wall),onScreenMs:log.length?log.at(-1).t-log[0].t:null,firstActionMs:log.length?log[0].t-started:null,calls,images,turns,saved:p?.saved,hits:p?.hits??0,miss:p?.miss??0,approved:log.filter(l=>/^approve/.test(l.k)).map(l=>l.k.slice(8)),outputTokens:usage?.output_tokens,cost,names,final}
  rows.push(row);writeFileSync(out,JSON.stringify(rows,null,1));console.log(JSON.stringify(row))
}
process.exit()
