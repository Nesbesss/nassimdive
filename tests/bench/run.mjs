// node tests/bench/run.mjs <chrome pid> <window> <out.json> <form|map|aim|all> <style,style> <rounds>
import {writeFileSync,existsSync,readFileSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
import {serve} from './server.mjs'
import {nassimdive,cua,cuaBrowser} from './drivers.mjs'
const [,,pid,win,out,job,styles,rounds='3']=process.argv,root=fileURLToPath(new URL('../..',import.meta.url)),{port,results}=await serve(),url='http://127.0.0.1:'+port
const nap=ms=>new Promise(r=>setTimeout(r,ms)),rows=existsSync(out)?JSON.parse(readFileSync(out,'utf8')):[]
for(let i=0;i<+rounds;i++)for(const style of styles.split(',')){
  const run=style+'-'+job+'-'+i+'-'+Date.now()%1e6,page=url+'/'+(job==='aim'?'aim':'dispatch')+'?run='+run+'&seed='+(100+i)
  const hits=async()=>{await nap(25);return results.get(run)?.hits??0};let d,note
  try{
    if(style==='nassimdive'){d=await nassimdive(root,+win);await d.goto(page)}
    else if(style==='browser'){d=await cuaBrowser();await d.goto(page)}
    else{const s=await nassimdive(root,+win);await s.goto(page);await s.stop();d=await cua(+pid,+win,style)}
    Object.assign(d.c.stats,{calls:0,ms:0,images:0});await nap(150)
    const t=performance.now();try{await d[job](job==='aim'?30:hits,hits)}catch(e){note=e.message.slice(0,300)}
    const wall=performance.now()-t;await nap(150);const p=results.get(run),log=p?.log??[]
    // Tool time leaves out the stand-in for the model's eyes, which only cua-driver needs.
    const row={job,style,i,toolMs:Math.round(style==='nassimdive'?wall:d.c.stats.ms),calls:d.c.stats.calls,images:d.c.stats.images,saved:p?.saved,hits:p?.hits??0,miss:p?.miss??0,approved:log.filter?.(l=>/^approve/.test(l.k)).length,pageMs:job==='aim'?p?.ms&&Math.round(p.ms):log.length?log.at(-1).t-log[0].t:null,note}
    rows.push(row);console.log(JSON.stringify(row));writeFileSync(out,JSON.stringify(rows,null,1))
  }catch(e){console.log(style,'setup failed',e.message.slice(0,300))}
  await d?.stop().catch(()=>{});await nap(300)
}
process.exit()
