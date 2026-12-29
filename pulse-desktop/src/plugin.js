// Hermes Desktop unified plugin. Build from pulse-desktop/ with npm run build.
import { ROUTES_AREA, SIDEBAR_NAV_AREA } from '@hermes/plugin-sdk'
import { jsx } from 'react/jsx-runtime'
import { useEffect, useRef, useState } from 'react'

const bundle = /* BUNDLE */
let loaded
function unpack() {
  if (!loaded) {
    const bytes = Uint8Array.from(atob(bundle), ch => ch.charCodeAt(0))
    const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))
    loaded = new Response(stream).text()
  }
  return loaded
}
const keys = ['pulse-theme','pulse-backdrop','pulse-backdrop-size','pulse-backdrop-style',
  'pulse-observer-mode','pulse.docs.sidebar','pulse.memory.sidebar','pulse.work.list.sort',
  'pulse.nav.automation','pulse.unified.stage','workboard-view-v2','telos-view','desktop-pins']
const preferences = ctx => Object.fromEntries(keys.flatMap(k => {
  const v=ctx.storage.get(k,null)
  return typeof v==='string' ? [[k,v]] : []
}))

// The child gets neither SDK access nor a gateway token. All privileged calls
// terminate at a known handler in this plugin. Never accept a URL from it.
async function handle(ctx,op,data) {
  if (op==='store' && keys.includes(data.key)) {
    if(data.value===null)ctx.storage.remove(data.key)
    else if(typeof data.value==='string' && data.value.length<=4096)ctx.storage.set(data.key,data.value)
    return true
  }
  if (op==='overview') return ctx.rest('/overview')
  if (op==='catalog') return ctx.rest('/pulse/catalog')
  if (op==='telos') return ctx.rest('/pulse/telos')
  if (op==='activity') return ctx.rest('/pulse/activity')
  if (op==='skill' && /^[A-Za-z0-9_-]{1,120}$/.test(data.name)) return ctx.rest('/pulse/skills/'+data.name)
  if (op==='create' || op==='update') {
    return ctx.rest('/pulse/'+op,{method:'POST',body:data})
  }
  throw Error('Unavailable in Hermes Desktop')
}

function Panel({ctx}) {
  const [html,setHtml] = useState('')
  const [error,setError] = useState('')
  const [generation,setGeneration]=useState(0)
  const channel=useRef(null)
  const frame=useRef(null)
  const mounted=useRef(false)
  useEffect(()=>{
    mounted.current=true
    unpack().then(setHtml).catch(()=>setError('Pulse could not unpack its offline assets. Rebuild or reinstall the plugin.'))
    return ()=>{mounted.current=false;channel.current?.close();channel.current=null}
  },[])
  function connect(){
    if(!mounted.current || !frame.current || channel.current)return
    const {port1,port2}=new MessageChannel()
    channel.current=port1
    port1.onmessage=async ({data:msg})=>{
      if(channel.current!==port1 || !msg || !Number.isSafeInteger(msg.id))return
      try {
        if(msg.op==='reload') {
          port1.close()
          channel.current=null
          setGeneration(v=>v+1)
          return
        }
        const result=await handle(ctx,msg.op,msg.data)
        port1.postMessage({id:msg.id,result})
      } catch {
        port1.postMessage({id:msg.id,error:'Hermes could not complete this request. Check the LifeOS agent plugin and the active profile.'})
      }
    }
    frame.current.contentWindow.postMessage({type:'lifeos-connect',prefs:preferences(ctx)},'*',[port2])
  }
  if(!html)return jsx('div',{role:'status',style:{padding:24},children:error||'Opening Pulse…'})
  return jsx('iframe',{title:'LifeOS Pulse',ref:frame,srcDoc:html,onLoad:connect,sandbox:'allow-scripts allow-forms',
    referrerPolicy:'no-referrer',style:{width:'100%',height:'100%',display:'block',flex:'1 1 auto',minHeight:0,border:0,background:'#0f121a'}},generation)
}
export default {
  id:'lifeos',name:'Pulse',
  register(ctx){
    ctx.registerMany([
      {id:'page',area:ROUTES_AREA,data:{path:'/pulse'},render:()=>jsx(Panel,{ctx})},
      {id:'nav',area:SIDEBAR_NAV_AREA,data:{path:'/pulse',label:'Pulse',codicon:'pulse'}}
    ])
  }
}
