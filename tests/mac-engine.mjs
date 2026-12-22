// Runs the upstream macro engine tests with Mac fixtures: Command shortcuts,
// POSIX paths and app names without .exe. One suite then covers both platforms.
import {readFileSync,writeFileSync,rmSync} from 'node:fs'
import {spawnSync} from 'node:child_process'
import {fileURLToPath} from 'node:url'

const from=fileURLToPath(new URL('./test-macro-engine.mjs',import.meta.url))
const to=fileURLToPath(new URL('./.mac-engine.generated.mjs',import.meta.url))
// These three assert Windows-only facts. tests/mac.test.mjs covers the first two for the Mac.
const skipped=['friendly aliases and hosted content match the requested process without relaunching',
  'title and launch PID cannot override executable identity, ambiguous matches or stale launch windows',
  'local passes the session, deadline and files, refreshes and continues the macro']
let text=readFileSync(from,'utf8')
  .replaceAll('ctrl+end','cmd+arrowdown').replaceAll('Ctrl+V','Cmd+V').replace(/ctrl\+(?=[a-z])/g,'cmd+')
  .replaceAll('alt+f4','cmd+w').replace(/C:(?:\\+|\/)/g,'/').replace(/\b([A-Za-z]+)\.exe\b/g,'$1')
for(const name of skipped) {
  if(!text.includes("test('"+name+"'")) throw Error('Upstream test renamed: '+name)
  text=text.replace("test('"+name+"'","test.skip('"+name+"'")
}
// On a Mac, agents get the page back after reflex. tests/mac.test.mjs covers that.
const pixels="[{op:'pageText'},{op:'reflex',color:'red'},{op:'findVisual'"
if(!text.includes(pixels)) throw Error('Upstream pixel step test changed')
text=text.replace(pixels,"[{op:'pageText'},{op:'findVisual'")
writeFileSync(to,text)
const r=spawnSync(process.execPath,['--test',to],{stdio:'inherit',env:{...process.env,NASSIMDIVE_PLATFORM:'darwin'}})
rmSync(to,{force:true})
process.exitCode=r.status??1
