import {useMemo, useSyncExternalStore} from 'react'

const origin = 'https://pulse.invalid'
let stack = [{url: origin+'/today', state:null as unknown}]
let index = 0
const listeners = new Set<()=>void>()
const current = () => stack[index].url
const subscribe = (fn:()=>void) => {listeners.add(fn); return ()=>{listeners.delete(fn)}}
export function url() { return new URL(current()) }
export function useUrl() {
  const href=useSyncExternalStore(subscribe,current,current)
  return useMemo(()=>new URL(href),[href])
}
export function usePathname() {return useUrl().pathname}
export function useSearchParams(){return useUrl().searchParams}
function announce(previous:URL,pop=false) {
  const next=url()
  listeners.forEach(fn=>fn())
  if (pop) window.dispatchEvent(new PopStateEvent('popstate',{state:stack[index].state}))
  if (previous.hash!==next.hash) {
    window.dispatchEvent(new HashChangeEvent('hashchange',{oldURL:previous.href,newURL:next.href}))
    requestAnimationFrame(()=>document.getElementById(next.hash.slice(1))?.scrollIntoView())
  }
  if(previous.pathname!==next.pathname) window.scrollTo(0,0)
  window.dispatchEvent(new CustomEvent('pulse-navigate',{detail:{path:next.pathname,back:index>0,forward:index+1<stack.length}}))
}
export function go(href:string|URL,replace=false,state:unknown=null) {
  const prev=url()
  let dest:URL
  try { dest=new URL(href||prev.href,prev) } catch { return }
  if(dest.origin!==origin) {
    if(/^https?:$/.test(dest.protocol)) window.dispatchEvent(new CustomEvent('pulse-link',{detail:dest.href}))
    return
  }
  dest.pathname = dest.pathname.replace(/\/+$/,'')||'/'
  if(replace||dest.href===prev.href) stack[index]={url:dest.href,state}
  else stack.splice(++index,stack.length,{url:dest.href,state})
  announce(prev)
}
export function step(delta:number){
  const prev=url()
  index=Math.max(0,Math.min(stack.length-1,index+delta))
  announce(prev,true)
}
const router={push:(href:string)=>go(href),replace:(href:string)=>go(href,true),back:()=>step(-1),forward:()=>step(1),prefetch:()=>{}}
export function useRouter(){return router}
Object.assign(window,{
  pulseLocation:new Proxy({},{
    get(_,key:string) {
      if(key==='reload')return ()=>window.dispatchEvent(new Event('pulse-reload'))
      if(key==='replace')return router.replace
      if(key==='assign')return router.push
      const location=url()
      const value=location[key]
      return typeof value==='function'?value.bind(location):value
    },
    set(_,key:string,value) {
      const location=url()
      location[key]=value
      go(location)
      return true
    }
  }),
  pulseHistory:{
    get state(){return stack[index].state},
    pushState:(state:unknown,_title:string,href:string)=>go(href,false,state),
    replaceState:(state:unknown,_title:string,href:string)=>go(href,true,state)
  }
})
window.open=(href)=>{if(href)go(href);return null}
document.addEventListener('click',event=>{
  const anchor=(event.target as Element)?.closest?.('a[href]')
  if(!anchor||event.defaultPrevented)return
  event.preventDefault()
  const href=anchor.getAttribute('href')
  if(href)go(href)
})
document.addEventListener('auxclick',event=>event.preventDefault())
document.addEventListener('submit',event=>event.preventDefault())
