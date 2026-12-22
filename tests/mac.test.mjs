// What differs on macOS. The shared engine behaviour is covered by mac-engine.mjs.
process.env.NASSIMDIVE_PLATFORM='darwin'
import assert from 'node:assert/strict'
import test from 'node:test'
import {spawnSync} from 'node:child_process'
import {existsSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
const {chord,destructiveKey,changesDocument}=await import('../scripts/plan.mjs')
const {localPath,isDialog}=await import('../scripts/platform.mjs')
const {validate}=await import('../scripts/controller.mjs')
const {executeMacro}=await import('../scripts/macro.mjs')

test('Command is a modifier, under any of its names',()=>{
  for(const keys of ['cmd+c','command+shift+z','meta+l','option+arrowleft','ctrl+a']) assert.equal(chord(keys,true),keys)
  for(const keys of ['cmd+command+c','win+c','cmd+']) assert.throws(()=>chord(keys,true),keys)
})
test('keys that can lose work need a title check with Command too',()=>{
  for(const keys of ['cmd+a','cmd+x','cmd+w','cmd+q','cmd+backspace','option+backspace','delete']) assert.ok(destructiveKey(keys),keys)
  for(const keys of ['cmd+c','cmd+v','cmd+f','enter']) assert.ok(!destructiveKey(keys),keys)
  for(const keys of ['cmd+t','cmd+w','cmd+n','cmd+o','cmd+1','cmd+shift+t','cmd+[']) assert.ok(changesDocument(keys),keys)
  assert.ok(!changesDocument('cmd+c'))
})
test('file paths are absolute POSIX paths to a file',()=>{
  for(const f of ['/Users/me/a b.txt','/tmp/ünï.pdf','/a/b?.txt']) assert.ok(localPath(f),f)
  for(const f of ['C:\\a.txt','a.txt','~/a.txt','//server/a.txt','/tmp/','/a\nb','',null]) assert.ok(!localPath(f),String(f))
})
test('sheets and dialogs count as native dialogs',()=>{
  assert.ok(isDialog('AXSheet') && isDialog('AXDialog') && !isDialog('AXWindow') && !isDialog(undefined))
})
test('operations that only exist on Windows are refused before any input',()=>{
  assert.throws(()=>validate([{op:'menu',window:1,x:1,y:1,title:'Copy'}]),/Not supported on macOS/)
  assert.doesNotThrow(()=>validate([{op:'click',window:1,x:1,y:1}]))
})

// A desktop with fixed windows. Launching an app that already runs brings its window forward.
function desktop(windows,launch) {
  const calls=[];let fg=windows[0].window
  return {calls,controller:{async run(session,actions) {
    const results=[]
    for(const a of actions) {
      calls.push(a)
      if(a.op==='windows') results.push(windows)
      if(a.op==='launch') { fg=launch?.(windows)??fg; results.push({pid:1}) }
      if(a.op==='focus') { fg=a.window; results.push({}) }
      if(a.op==='state') results.push({window:a.window,active:fg===a.window,pid:windows.find(w=>w.window===a.window).pid,title:''})
      if(a.op==='ui') results.push({window:a.window,controls:[{control:1,type:'Button',name:'Go',x:1,y:1}]})
      if(a.op==='settle') return {completed:0,error:'unsupported'}
    }
    return {completed:actions.length,results,foreground:fg}
  }}}
}
test('open matches the name on disk, the shown name and common aliases, and never relaunches',async()=>{
  for(const [app,win] of [['chrome',{app:'Google Chrome'}],['Google Chrome',{app:'Google Chrome'}],['edge',{app:'Microsoft Edge'}],['calc',{app:'Calculator'}],
    ['notepad',{app:'TextEdit'}],['explorer',{app:'Finder'}],['vs code',{app:'Code',bundle:'Visual Studio Code'}],['Rekenmachine',{app:'Rekenmachine',bundle:'Calculator'}],['calculator',{app:'Rekenmachine',bundle:'Calculator'}]]) {
    const d=desktop([{window:10,pid:1,title:app,app:'Other'},{window:30,pid:2,title:'Work',...win}])
    const r=await executeMacro(d.controller,'s',{steps:[{op:'open',app,ms:40}]})
    assert.equal(r.ok,true,app+': '+r.error); assert.equal(r.window,30,app)
    assert.ok(!d.calls.some(a=>a.op==='launch'),app)
  }
})
test('a title cannot stand in for the app, and two windows of one app stay ambiguous',async()=>{
  const chat=desktop([{window:10,pid:1,title:'Spotify tips',app:'Google Chrome'}])
  assert.equal((await executeMacro(chat.controller,'s',{steps:[{op:'open',app:'Spotify',ms:10},{op:'click',target:'Go'}]})).ok,false)
  assert.ok(!chat.calls.some(a=>a.op==='click'))
  const two=desktop([{window:10,pid:1,title:'A',app:'Google Chrome'},{window:11,pid:1,title:'B',app:'Google Chrome'}])
  const r=await executeMacro(two.controller,'s',{steps:[{op:'open',app:'chrome'}]})
  assert.equal(r.ok,false); assert.equal(r.candidates.length,2)
})
test('every browser channel gets its fields set directly, other apps are typed into',async()=>{
  for(const [app,op] of [['Google Chrome','setValue'],['Google Chrome for Testing','setValue'],['Google Chrome Canary','setValue'],['Firefox Developer Edition','setValue'],['Safari Technology Preview','setValue'],['Slack','text']]) {
    const calls=[];let value=''
    const controller={async run(session,actions) {
      const results=[]
      for(const a of actions) {
        calls.push(a.op)
        if(a.op==='windows') results.push([{window:10,pid:1,title:'T',app}])
        if(a.op==='state') results.push({window:10,active:true,pid:1,title:'T',app})
        if(a.op==='setValue' || a.op==='text') value=a.text
        if(a.op==='setValue' || a.op==='value') results.push({window:10,control:1,value})
        if(a.op==='ui') results.push({window:10,controls:[{control:1,type:'Edit',name:'City',x:1,y:1,value}]})
        if(a.op==='settle') return {completed:0,error:'unsupported'}
      }
      return {completed:actions.length,results,foreground:10}
    }}
    const r=await executeMacro(controller,'s',{window:10,steps:[{op:'fill',target:'City',value:'Amsterdam'}]})
    assert.equal(r.ok,true,app+': '+r.error)
    assert.deepEqual(calls.filter(c=>c==='setValue' || c==='text'),[op],app)
  }
})
test('a macro that ends in reflex returns the page, so nobody has to look again',async()=>{
  const calls=[],view={window:10,controls:[{control:1,type:'Text',name:'Map clear',x:1,y:1}]},state={window:10,active:true,pid:1,title:'T',app:'Google Chrome'}
  const controller={async run(session,actions) {
    const results=[]
    for(const a of actions) {
      calls.push(a.op)
      if(a.op==='windows') results.push([{window:10,pid:1,title:'T',app:'Google Chrome'}])
      if(a.op==='state') results.push(state)
      if(a.op==='ui') results.push({...view,controls:[]})
      if(a.op==='reflex') results.push({count:4,reason:'times'})
      if(a.op==='settle') results.push({state,ui:view,settled:true})
    }
    return {completed:actions.length,results,foreground:10}
  }}
  const spec={window:10,steps:[{op:'reflex',color:'#ff2d55',times:4}]}
  const r=await executeMacro(controller,'s',spec,{format:'dense'})
  assert.equal(r.ok,true,r.error); assert.equal(r.reflex.count,4); assert.match(r.dense,/Map clear/)
  assert.deepEqual(calls.slice(calls.indexOf('reflex')),['reflex','settle'])
  // JSON callers keep the exact native sequence.
  calls.length=0
  assert.equal((await executeMacro(controller,'s',spec)).ok,true)
  assert.ok(!calls.includes('settle'))
})
const helper=fileURLToPath(new URL('../scripts/nassimdive-mac',import.meta.url))
test('the native helper starts and reports its version',{skip:process.platform!=='darwin' || !existsSync(helper)},()=>{
  assert.match(spawnSync(helper,['--version'],{encoding:'utf8'}).stdout,/^5\.2\.0-mac/)
})
