import {work,goals,phaseFor} from './work'
import {usage} from './usage'
import {reference} from './reference'
import {earth,routes} from 'pulse-pages'
import {request,notice} from './bridge'
import {SOURCES} from 'pulse-samples/registry'
import {routeOf} from 'pulse-samples/overlay'

export const privateView=()=>localStorage.getItem('pulse-observer-mode')==='1'
const inactive='This source needs a separate Pulse integration. No changes were made.'
const unavailable={state:'not-configured',title:'Not connected',message:inactive}
function defaults(route:string){
  const source=SOURCES.find(s=>s.routes.includes(route))
  if(!source)return null
  const parts=source.parts?.[route]
  return parts ? {unavailable:Object.fromEntries(Object.keys(parts).map(key=>[key,unavailable]))}
    : {configured:false,reason:inactive}
}
export function today(snapshot,now=new Date(),personal:any=null){
  const result:any={...defaults('/api/today'),generated_at:now.toISOString(),
    date:now.toLocaleDateString('sv-SE'),greeting:now.getHours()<12?'Good morning':now.getHours()<18?'Good afternoon':'Good evening',
    waiting:[],decisions:[],errors:{},agenda:null,blockers:{items:[],total:0,counts:{board:0,achilles_open:null,achilles_high:0}}}
  if(!snapshot || (!snapshot.isas.length && !personal?.configured))return result
  const active=snapshot.isas.filter(g=>g.phase!=='complete')
  const goals=active.map(g=>({id:g.id,title:g.title,text:g.goal,by:null,days:null,moving:g.phase!=='observe'}))
  for(const g of personal?.goals??[])goals.push({id:g.id,title:g.title,text:g.summary||g.title,by:null,days:null,moving:false})
  const items=active.flatMap(g=>g.criteria.filter(c=>!c.complete).map(c=>({
    key:g.id+'/'+c.id,title:c.text,detail:g.title,kind:'reminder',when:null,days:null,state:'upcoming',goal:g.id
  })))
  result.todos={items,older:0,watching:0}
  result.horizons={today:items.map(c=>({key:'todo:'+c.key,kind:'do',text:c.title,sub:c.detail,goal:c.goal,owner:'you',when:null,
    days:null,count:null,done:false,href:'/hermes'})),week:[],month:[],goals,parked:0,pace_as_of:null,pace_stale:false}
  result.work={top:active.map((g,i)=>({number:i+1,title:g.title,url:'/hermes',column:g.phase,priority:null,owner:'you',
    fire:false,updatedAt:g.updated_at})),counts:{active:goals.length},stale:false}
  result.motion=active.map(g=>({key:g.id,kind:'card',title:g.title,state:g.phase,detail:g.goal,at:g.updated_at,href:'/hermes',launch:null,card:null}))
  // Never mix an example priority or blocker with the user's own work.
  result.recommendation=null
  result.call=null
  for(const key of ['goals','todos','work','prioritize','blockers'])delete result.unavailable[key]
  return result
}
function nav(route:string,body:any){
  const key='desktop-pins'
  const bar={pins:[],slots:[],order:[],hidden:[],...JSON.parse(localStorage.getItem(key)||'{}')}
  const {href}=body
  const exclude=(list)=>list.filter(h=>h!==href)
  if(route.endsWith('/order') && Array.isArray(body.hrefs))bar.order=body.hrefs
  if(routes.includes(href)){
    if(route.endsWith('/pin'))bar.pins=body.pinned?[...exclude(bar.pins),href]:exclude(bar.pins)
    if(route.endsWith('/hide'))bar.hidden=body.hidden?[...exclude(bar.hidden),href]:exclude(bar.hidden)
    if(route.endsWith('/visit'))bar.slots=[href,...exclude(bar.slots)].slice(0,8)
  }
  if(route.endsWith('/reset'))localStorage.removeItem(key)
  else if(!route.endsWith('/top'))localStorage.setItem(key,JSON.stringify(bar))
  return route.endsWith('/reset')?{}:bar
}
async function read(route:string,hidden:boolean,params:URLSearchParams){
  const hint='Hermes Desktop uses the LifeOS plugin. The standalone daemon is off.'
  switch(route){
    case '/api/config/modules':return {modules:{},reasons:{}}
    case '/api/config/timezone':return {timezone:Intl.DateTimeFormat().resolvedOptions().timeZone}
    case '/api/personal-pages':return {pages:[]}
    case '/api/onboarding/state':return {templateMode:hidden||!(await request('telos')).configured,daName:'Hermes'}
    case '/api/pulse/health':return {ok:false,status:'offline',reason:hint}
    case '/api/doctor':return {manifest:{present:false,hint,capabilities:[]},heartbeat:{present:false,hint},reconcile:{unwired:[],missing:[],note:hint}}
    case '/api/tab-freshness':return {perFile:[],tier:'unknown'}
    case '/api/work/starts':return {launches:[]}
    case '/api/cosmos':return null
    case '/api/security':return {model:'Hermes Desktop',description:'Hermes manages tool permissions. This view cannot inspect its approval rules.',denyList:[]}
    case '/api/wiki/hooks':return {hooks:[],events:[],total:0}
    case '/api/wiki/skills':return hidden?{skills:[],total:0}:await request('catalog')
    case '/api/today':{
      if(hidden)return today(null)
      const [snapshot,personal]=await Promise.all([request('overview'),request('telos')])
      return today(snapshot,new Date(),personal)
    }
    case '/api/telos/overview':return hidden?defaults(route):await request('telos')
    case '/api/workflows':return {items:[],records:[],workflows:[],sources:[],generated_at:new Date().toISOString()}
    case '/api/workflows/graphs':return {graphs:[],definitions:[]}
    case '/api/workflows/live':return {running:[],loaded:[],items:[],states:{}}
    case '/api/workflows/pause-state':return {paused:true}
    case '/api/workflows/waiting':return {waiting:[],items:[]}
  }
  if(!hidden && (route==='/api/work'||route==='/api/work/board'||route==='/api/life/work'||route.startsWith('/api/work/card/'))){
    const snapshot=await request('overview')
    if(snapshot.isas.length)return work(route,snapshot)
  }
  if(!hidden && route==='/api/life/goals'){
    const personal=await request('telos')
    if(personal.configured)return goals(personal)
  }
  if(!hidden && ['/api/usage/summary','/api/usage/trend','/api/usage/models'].includes(route)){
    const records=await request('activity')
    if(records.error)throw Error(records.error)
    if(records.days.length)return usage(route,params.get('range'),records.days)
  }
  if(!hidden && route.startsWith('/api/wiki/skills/'))return request('skill',{name:decodeURIComponent(route.slice(17))})
  return reference(route,params,defaults(route))
}
async function localFetch(input:RequestInfo|URL,init:RequestInit={}){
  const path=String(input)
  const route=routeOf(path)
  if(route==='/room-field/earth.json')return new Response(earth,{headers:{'Content-Type':'application/json'}})
  if(!path.startsWith('/api/'))return new Response(null,{status:404})
  const method=(init.method||'GET').toUpperCase()
  const body=typeof init.body==='string'?JSON.parse(init.body):{}
  const hidden=privateView()
  const json=(data:unknown,status=200)=>Response.json(data,{status,headers:hidden?{'X-Pulse-Observer':'projected'}:{}})
  if(route==='/api/obfuscate'){
    if(method==='POST' && body.action==='toggle'){
      localStorage.setItem('pulse-observer-mode',hidden?'0':'1')
      document.documentElement.classList.add('observer-cover')
      return Response.json({on:!hidden})
    }
    return json({on:hidden})
  }
  if(route.startsWith('/api/nav/'))return json(nav(route,body))
  if(method!=='GET'){
    if(route==='/api/work/refresh')return json({ok:true})
    if(!hidden && route==='/api/work/create' && method==='POST' && typeof body.title==='string'){
      const record=await request('create',{title:body.title,goal:body.title,criteria:[body.title]})
      const current=await request('overview')
      return json({number:current.isas.find(g=>g.id===record.id)?.number})
    }
    if(!hidden && route==='/api/work/move' && method==='POST'){
      const phase=phaseFor(body.to)
      const current=await request('overview')
      const record=current.isas.find(g=>g.number===body.card)
      if(phase&&record)return json(await request('update',{id:record.id,phase}))
    }
    if(!hidden && route==='/api/today/todo' && method==='POST' && body.action==='done' && /^[\da-f-]{36}\/ISC-\d+$/.test(body.key)){
      const [id,criterion]=body.key.split('/')
      await request('update',{id,criterion})
      return json({todos:today(await request('overview')).todos})
    }
    notice(inactive)
    return json({error:inactive},409)
  }
  try{
    const value=await read(route,hidden,new URL(path,"https://pulse.invalid").searchParams)
    if(value===null && route!=='/api/cosmos')return json({error:inactive},404)
    return json(value)
  }catch{
    return json({error:'Hermes profile unavailable.'},503)
  }
}
Object.assign(window,{pulseFetch:localFetch,fetch:localFetch})
// Upstream's query hooks continue to poll. With no daemon there is no SSE
// session to reconnect and no reason to request the host's own /api endpoints.
class OfflineSource extends EventTarget {
  readyState=2
  close(){}
  constructor(){super();setTimeout(()=>this.onerror?.(new Event('error')),0)}
}
Object.defineProperty(window,'EventSource',{value:OfflineSource})
