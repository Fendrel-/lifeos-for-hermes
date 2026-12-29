import {docs} from 'pulse-pages'

const leaves=docs.map(({slug,category,title,group})=>({label:title,slug,category,group}))
const tree=[{label:'Documentation',children:['Hermes','Upstream LifeOS'].map(label=>{
  const children=leaves.filter(leaf=>leaf.group===label)
  return {label,count:children.length,children}
})}]
const nodes=docs.map(({slug:id,category,title})=>({id,category,title,backlinkCount:0}))
const edges=docs.flatMap(doc=>doc.wikilinks.flatMap(target=>{
  const other=nodes.find(n=>n.id===target||n.title===target)
  if(!other||other.id===doc.slug)return []
  other.backlinkCount++
  return [{source:doc.slug,target:other.id}]
}))
const stats={totalPages:docs.length,totalSystem:docs.length,totalPeople:0,totalCompanies:0,totalIdeas:0,totalBooks:0}
const chain=[
  ['HermesContext','context','How the agent loads LifeOS'],
  ['HermesConstitution','doctrine','Hermes operating rules'],
  ['HermesAlgorithm','isa','The seven phases and success criteria'],
  ['HermesPulse','run','How the dashboard runs'],
  ['HermesInterview','ondemand','A user-initiated interview']
].map(([id,stage,role])=>{
  const doc=docs.find(d=>d.slug===id)
  return {id:id==='HermesConstitution'?'doctrine':id,stage,role,name:doc.title,rel:doc.filePath,loaded:'Shipped reference',editable:false,kind:'markdown',
    bytes:new TextEncoder().encode(doc.content).length,mtime:null,summary:null}
})
export function reference(route:string,params:URLSearchParams,base:any){
  if(route==='/api/wiki')return {...base,tree,stats,recentChanges:[]}
  if(route==='/api/wiki/graph')return {...base,nodes,edges}
  if(route.startsWith('/api/wiki/doc/'))return docs.find(d=>d.slug===decodeURIComponent(route.slice(14)))??null
  if(route==='/api/algorithm-tab')return {...base,generated_at:new Date().toISOString(),version:'Hermes',claims:{total:0,hook:0,check:0,self:0},
    stages:chain.map(c=>c.stage),chain,versions:[],summary:null,generating:false,errors:null,summary_available:false}
  if(route==='/api/algorithm-tab/file'){
    const id=params.get('id')
    const doc=docs.find(d=>d.slug===(id==='doctrine'?'HermesConstitution':id))
    return doc?{id,content:doc.content,mtime:null,editable:false}:null
  }
  if(route==='/api/share/status')return {state:'idle'}
  if(route==='/api/vigil/running')return {...base,available:false,reason:'Local process monitoring is off in Hermes.',trees:[],findings:[],procs:0,generated_at:new Date().toISOString(),scan_ms:0,verdicts_at:null}
  if(route==='/api/vigil/health'){
    const areas=[
      ['machine','Machine',['CPU','GPU']],['work','Running work',['Stragglers','Idle']],
      ['cron','Scheduled work',['Scheduler']],['services','Services',['Readers','Watches','Texts']]
    ].map(([key,title,names])=>({key,title,state:'unknown',summary:'No reading',
      checks:(names as string[]).map(name=>({name,state:'unknown',readout:'No reading',detail:''}))}))
    return {...base,available:true,generated_at:new Date().toISOString(),state:'unknown',line:'No watcher connected',
      counts:{ok:0,bad:0,watch:0,unknown:8},areas,caught:[],caught_total:0,caught_window_hours:24}
  }
  return base
}
