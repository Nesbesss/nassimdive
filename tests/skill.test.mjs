// Every example in the skill must be something the engine accepts.
import assert from 'node:assert/strict'
import test from 'node:test'
import {readFileSync,existsSync} from 'node:fs'
import {compileMacro,macroSchema,formatDenseMacroResult} from '../scripts/macro.mjs'
const root=new URL('../',import.meta.url), text=readFileSync(new URL('SKILL.md',root),'utf8')
const blocks=[...text.matchAll(/```json\s+([\s\S]*?)```/g)].map(m=>JSON.parse(m[1]))
const inline=[...text.matchAll(/`(\{"op".*?\})`/g)].map(m=>JSON.parse(m[1]))
// Shortcuts and file paths differ per system, and the skill shows the Mac form.
const mac=process.platform==='darwin'

test('the skill has a name and a description that fits',()=>{
  const head=text.match(/^---\nname: ([a-z0-9-]+)\ndescription: (.+)\n---\n/)
  assert.equal(head?.[1],'nassimdive'); assert.ok(head[2].length<=1024,'description is '+head[2].length+' characters')
})
test('full requests compile',()=>{
  assert.ok(blocks.length>=8)
  for(const b of blocks) {
    assert.ok(['macro','stop'].includes(b.command))
    if(b.macro) assert.doesNotThrow(()=>compileMacro(b.macro),JSON.stringify(b))
    if(b.replace) assert.doesNotThrow(()=>compileMacro({window:1,steps:[b.replace]}))
  }
})
test('every step in the table compiles',{skip:!mac},()=>{
  assert.ok(inline.length>=15)
  for(const s of inline) assert.doesNotThrow(()=>compileMacro({window:1,steps:[s]}),JSON.stringify(s))
  for(const extra of [{button:'right'},{double:true}]) assert.doesNotThrow(()=>compileMacro({window:1,steps:[{op:'click',target:'Save',...extra}]}))
})
test('the listed assert types are the real ones',()=>{
  const listed=[...text.match(/`assert` types: (.+)\./)[1].matchAll(/`(\w+)`/g)].map(m=>m[1]).sort()
  const real=macroSchema.properties.steps.items.oneOf.find(v=>v.properties.op.enum[0]==='assert').properties.type.enum
  assert.deepEqual(listed,[...real].sort())
})
test('the sample reply is what the formatter prints',()=>{
  const reply=formatDenseMacroResult({window:10,title:'Dispatch - Google Chrome',scope:'page',total:4,session:'4914…',ok:true,stepsExecuted:3,controls:[
    {control:12,type:'Edit',name:'Customer name',value:'Ari Stone'},{control:15,type:'ComboBox',name:'Priority',value:'Urgent'},
    {control:18,type:'CheckBox',name:'Insured',toggle:'on'},{type:'Text',name:'Job saved'}]})
  assert.equal(text.match(/```text\n([\s\S]*?)\n```/)[1],reply)
})
test('linked files exist',()=>{ for(const m of text.matchAll(/\]\((\S+?)\)/g)) assert.ok(existsSync(new URL(m[1],root)),m[1]) })
