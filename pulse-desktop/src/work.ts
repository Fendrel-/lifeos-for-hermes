// Map the existing Hermes goal lifecycle onto Pulse's board columns.
const columns=[
  ['triage','Inbox','needs-triage','observe'],
  ['queued','Queued','queued','think'],
  ['ready','Ready','ready','plan'],
  ['running','In-Progress','in-progress','execute'],
  ['review','In-Review','in-review','verify'],
  ['done','Done','done','complete']
]
const columnOf=phase=>columns.find(c=>c[3]===({build:'execute',learn:'verify'}[phase]||phase))||columns[0]
export function phaseFor(target:string){
  return columns.find(c=>c[2]===target)?.[3]
}
export function work(route,snapshot){
  const cards=snapshot.isas.map(g=>{
    const [key,label,status]=columnOf(g.phase)
    const ageHours=Math.max(0,Math.floor((Date.now()-Date.parse(g.updated_at))/3600000))
    return {number:g.number,title:g.title,body:g.goal,url:'/hermes',status,column:key,label,state:g.phase==='complete'?'closed':'open',
      assignees:[],source:'Hermes',principal_stated_goal:g.goal,ageHours,createdAt:g.created_at,updatedAt:g.updated_at,
      agent:null,children:g.progress.complete+'/'+g.progress.total,childrenDone:g.progress.complete===g.progress.total,
      blockReason:null,age:ageHours<1?'just now':ageHours+'h',dispatchable:false,session:null,parent:null,labels:[g.phase],history:[]}
  })
  if(route.startsWith('/api/work/card/'))return cards.find(c=>String(c.number)===route.split('/').pop())??null
  if(route==='/api/work/board')return {repo:'Hermes',total:cards.length,shown:cards.length,showAll:true,
    columns:columns.map(([key,label])=>({key,label,cards:cards.filter(c=>c.column===key)}))}
  if(route==='/api/life/work')return {projects:[],currentFocus:cards.find(c=>c.state==='open')?.title,algorithmSessions:[]}
  const items=cards.map(c=>({...c,column:c.label}))
  return {config:{repo:'Hermes',columns:columns.map(c=>c[1]),poll_interval_seconds:60},items,
    columns:Object.fromEntries(columns.map(([,label])=>[label,items.filter(c=>c.column===label)])),lastFetch:new Date().toISOString(),stale:false}
}
export function goals(data){
  const rows=key=>(data[key]||[]).map(g=>({heading:g.id,body:g.title}))
  return {goals:(data.goals||[]).map(g=>({id:g.id,text:g.title,progress:g.pct})),mission:rows('missions'),
    problems:rows('problems'),strategies:rows('strategies'),challenges:rows('challenges')}
}
