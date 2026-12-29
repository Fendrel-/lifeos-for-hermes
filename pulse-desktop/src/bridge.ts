// Only this port carries data across the opaque iframe boundary.
let port:MessagePort
let seq=0
const pending=new Map<number,{resolve:Function,reject:Function,timer:number}>()
let start:()=>void
export const ready=new Promise<void>(resolve=>{start=resolve})
export async function request<T=any>(op:string,data:unknown={}):Promise<T>{
  await ready
  return new Promise((resolve,reject)=>{
    const id=++seq
    const timer=window.setTimeout(()=>{pending.delete(id);reject(Error('Hermes did not answer in time.'))},15000)
    pending.set(id,{resolve,reject,timer})
    port.postMessage({id,op,data})
  })
}
function cache(sync:boolean) {
  const items=new Map<string,string>()
  function put(key:string,value:string|null) {
    if(value===null)items.delete(key)
    else items.set(key,String(value))
    if(sync && port)request('store',{key,value}).catch(()=>{})
  }
  return {
    get length(){return items.size},
    key:(index:number)=>Array.from(items.keys())[index]??null,
    getItem:(k:string)=>items.get(k)??null,
    setItem:put, removeItem:(k:string)=>put(k,null),
    clear:()=>[...items.keys()].forEach(k=>put(k,null))
  }
}
Object.defineProperties(window,{
  localStorage:{value:cache(true)},sessionStorage:{value:cache(false)}
})
function connect(event:MessageEvent) {
  if(event.source!==parent || event.data?.type!=='lifeos-connect' || event.ports.length!==1 || port)return
  window.removeEventListener('message',connect)
  for(const [k,v] of Object.entries(event.data.prefs??{}))if(typeof v==='string')localStorage.setItem(k,v)
  port=event.ports[0]
  port.onmessage=({data})=>{
    const p=pending.get(data.id)
    if(!p)return
    clearTimeout(p.timer)
    pending.delete(data.id)
    if(data.error)p.reject(new Error(data.error))
    else p.resolve(data.result)
  }
  start()
}
window.addEventListener('message',connect)
window.addEventListener('pulse-reload',()=>void request('reload').catch(()=>{}))
export function notice(message:string) { window.dispatchEvent(new CustomEvent('pulse-notice',{detail:message})) }
// Text is displayed for manual copying. No clipboard-read or top-level window
// privileges are needed, even for an external link or a suggested prompt.
Object.defineProperty(navigator,'clipboard',{value:{
  async writeText(text:string){window.dispatchEvent(new CustomEvent('pulse-link',{detail:text}))}
}})
