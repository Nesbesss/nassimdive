// The same jobs for each tool, with no model in the loop: a 15-action form,
// 4 moving targets, and 30 targets that jump after each hit.
import {execFileSync} from 'node:child_process'
import {writeFileSync,readFileSync,mkdtempSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {connect} from './mcp-client.mjs'
export const RED='#ff2d55'
export const fields=[['Customer name','Amina Verhoeven'],['Contact email','amina@example.com'],['Phone number','020-123-4567'],['Street address','Keizersgracht 12'],['City','Amsterdam'],['Reference','JOB-7781']]
export const choices=[['Priority','Urgent'],['Region','West'],['Vehicle','Truck']]
export const checks=['Fragile goods','Signature required','Insured']
export const buttons=['Save job','Approve T-204','Approve T-101']

const formSteps=()=>[...fields.map(([target,value])=>({op:'fill',target,value})),...choices.map(([target,option])=>({op:'select',target,option})),...checks.map(target=>({op:'toggle',target,desired:true})),
  {op:'click',target:'Save job'},{op:'waitFor',target:'Job saved'},...buttons.slice(1).map(target=>({op:'click',target}))]

export async function nassimdive(root,window){
  const c=await connect(process.execPath,[join(root,'scripts/mcp.mjs')]);let session
  const macro=async(steps,extra={})=>{const r=await c.call('desktop',{command:'macro',format:'json',keepSession:true,...(session&&{session}),macro:{window,scope:'page',steps,...extra}});let d={};try{d=JSON.parse(r.text)}catch{};session=d.session??session;if(r.error||d.ok===false||d.error)throw Error('nassimdive: '+(d.error??r.text).slice(0,300));return d}
  return {name:'nassimdive-mac',c,
    goto:url=>macro([{op:'navigate',url}],{scope:'window'}),
    form:async()=>{await macro([])
      await macro(formSteps())},
    map:async()=>{await macro([{op:'click',target:'Start map'},{op:'reflex',color:RED,times:4,ms:8000}])},
    all:async()=>{await macro([]);await macro([...formSteps(),{op:'click',target:'Start map'},{op:'reflex',color:RED,times:4,ms:8000}])},
    aim:async n=>{await macro([{op:'click',target:'Start round'},{op:'reflex',color:RED,times:n,ms:20000}])},
    stop:async()=>{await c.call('desktop',{command:'stop',session}).catch(()=>{});c.close()}}
}

// Finds the red target in a screenshot. Stands in for the model's eyes and is not timed.
const dir=mkdtempSync(join(tmpdir(),'nassimdive-bench-'))
export function locate(image){
  const f=join(dir,'a.'+(image.mimeType.split('/')[1]??'png')),o=join(dir,'a.bmp');writeFileSync(f,Buffer.from(image.data,'base64'));execFileSync('sips',['-s','format','bmp',f,'--out',o],{stdio:'ignore'})
  const b=readFileSync(o),off=b.readUInt32LE(10),w=b.readInt32LE(18),hh=b.readInt32LE(22),h=Math.abs(hh),bpp=b.readUInt16LE(28)/8,row=Math.ceil(w*bpp/4)*4;let n=0,sx=0,sy=0
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){const i=off+(hh>0?h-1-y:y)*row+x*bpp;if(b[i+2]>205&&b[i+1]<90&&b[i]>45&&b[i]<130){n++;sx+=x;sy+=y}}
  return n<60?null:{x:Math.round(sx/n),y:Math.round(sy/n),n,w,h}
}
export async function cua(pid,window_id,style){
  const c=await connect('cua-driver',['mcp']),session='bench-'+style+'-'+Date.now().toString(36),wait=style==='tuned'?{post_action_wait:'none'}:{};let lost=0
  const call=async(n,a)=>{const r=await c.call(n,{session,...a});if(r.error)throw Error('cua '+n+': '+r.text.slice(0,300));return r}
  const read=async(x={})=>call('get_window_state',{pid,window_id,max_elements:600,tree_format:'elements',...x})
  const token=(els,label,roles)=>{const e=els.find(e=>(e.label??'').trim()===label&&roles.some(r=>(e.role??'').includes(r)));if(!e)throw Error('cua: no element '+label);return e.element_token}
  const act=async list=>{
    if(style==='single'){for(const [tool,args] of list)await call(tool,{pid,window_id,...args});return}
    const r=await call('run_steps',{pid,window_id,steps:list.map(([tool,args])=>({tool,args:{...args,...wait}})),observe:{}});const bad=r.data?.steps?.find(s=>!s.ok);if(bad)throw Error('cua step: '+JSON.stringify(bad).slice(0,300))}
  const targets=async(n,visible)=>{let hit=0;for(let tries=0;hit<n&&tries<n*2;tries++){const s=await call('get_window_state',{pid,window_id,include_accessibility_tree:false}),p=s.images[0]&&locate(s.images[0]);if(!p){lost++;continue};await call('click',{target:{kind:'window',pid,window_id},x:p.x,y:p.y});hit=await visible()}}
  return {name:'cua-driver '+style,c,
    form:async()=>{const els=(await read({include_screenshot:false})).data.elements
      await act([...fields.map(([l,value])=>['set_value',{element_token:token(els,l,['TextField','TextArea']),value}]),...choices.map(([l,value])=>['set_value',{element_token:token(els,l,['PopUp']),value}]),
        ...checks.map(l=>['click',{element_token:token(els,l,['CheckBox'])}]),...buttons.map(l=>['click',{element_token:token(els,l,['Button'])}])])
      if(style==='single')await read({include_screenshot:false,since:'latest',tree_format:'markdown'})},
    map:async hits=>{const els=(await read({include_screenshot:false})).data.elements;await act([['click',{element_token:token(els,'Start map',['Button'])}]]);await targets(4,hits)},
    aim:async(n,hits)=>{const els=(await read({include_screenshot:false})).data.elements;await act([['click',{element_token:token(els,'Start round',['Button'])}]]);await targets(n,hits)},
    lost:()=>lost,stop:async()=>{await c.call('end_session',{session}).catch(()=>{});c.close()}}
}

// cua-driver's own route for web pages: a browser that it launches and drives directly.
export async function cuaBrowser(){
  const c=await connect('cua-driver',['mcp']),session='bench-browser-'+Date.now().toString(36);let lost=0,pid,ids,W
  const call=async(n,a)=>{const r=await c.call(n,{session,...a});if(r.error||r.data?.status==='refused')throw Error('cua '+n+': '+r.text.slice(0,300));return r}
  pid=(await call('browser_prepare',{allow_launch:true,profile:{mode:'isolated_new'}})).data.prepared_pid
  W=(await call('list_windows',{pid})).data.windows[0].window_id
  const b=(await call('get_browser_state',{pid,window_id:W})).data;ids={target_id:b.target_id,tab_id:b.tabs[0].tab_id}
  const read=async()=>{const r=await call('get_browser_state',{pid,window_id:W,...ids});const ids2={'Save job':'id=save','Start map':'id=start','Start round':'id=start'};return name=>{const e=r.data.refs.find(e=>(e.label??'').includes('aria-label='+name)||ids2[name]&&(e.label??'').split(' ').includes(ids2[name]));if(!e)throw Error('cua browser: no element '+name);return e.ref}}
  const targets=async(n,visible)=>{let hit=0;for(let tries=0;hit<n&&tries<n*2;tries++){const s=await call('get_browser_state',{pid,window_id:W,...ids,include_snapshot:false,include_screenshot:true}),p=s.images[0]&&locate(s.images[0]);if(!p){lost++;continue};const k=s.data.screenshot;await call('browser_click',{...ids,x:p.x*k.pixel_to_css_scale_x,y:p.y*k.pixel_to_css_scale_y});hit=await visible()}}
  return {name:'cua-driver browser',c,raw:async()=>(await call('get_browser_state',{pid,window_id:W,...ids})).data,lost:()=>lost,
    goto:async url=>{await call('browser_navigate',{...ids,url});await new Promise(r=>setTimeout(r,600))},
    form:async()=>{const ref=await read();for(const [l,text] of fields)await call('browser_type',{...ids,ref:ref(l),text,replace:true});for(const [l,label] of choices)await call('browser_select',{...ids,ref:ref(l),label});for(const l of [...checks,...buttons])await call('browser_click',{...ids,ref:ref(l)});await read()},
    map:async hits=>{const ref=await read();await call('browser_click',{...ids,ref:ref('Start map')});await targets(4,hits)},
    aim:async(n,hits)=>{const ref=await read();await call('browser_click',{...ids,ref:ref('Start round')});await targets(n,hits)},
    stop:async()=>{await c.call('end_session',{session}).catch(()=>{});c.close()}}
}
