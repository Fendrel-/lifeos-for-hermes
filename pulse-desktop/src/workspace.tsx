import {useState} from 'react'
import {useQuery,useQueryClient} from '@tanstack/react-query'
import {request} from './bridge'
import {go} from './navigation'
import {Plus,ArrowRight,Check,Layers3,RefreshCw} from 'lucide-react'
const phases=['observe','think','plan','build','execute','verify','learn','complete']

export function Workspace(){
  const client=useQueryClient()
  const {data,isError,isLoading,refetch}=useQuery({queryKey:['hermes'],queryFn:()=>request('overview'),retry:false,refetchInterval:30000})
  const [create,setCreate]=useState(false)
  const [busy,setBusy]=useState(false)
  const [error,setError]=useState('')
  const [filter,setFilter]=useState('active')
  const [query,setQuery]=useState('')
  const [open,setOpen]=useState('')
  const groups=data?.isas??[]
  const matches=groups.filter(g=>(filter==='all'||(filter==='active')===(g.phase!=='complete')) &&
    (g.title+' '+g.goal).toLowerCase().includes(query.toLowerCase()))
  async function save(op,data){
    if(busy)return
    setBusy(true)
    setError('')
    try{
      const row=await request(op,data)
      await client.invalidateQueries()
      if(op==='create'){setCreate(false);setFilter('active');setQuery('');setOpen(row.id)}
      return true
    }catch(e){setError(e.message);return false}
    finally{setBusy(false)}
  }
  function submit(event){
    event.preventDefault()
    const input=new FormData(event.currentTarget)
    const criteria=String(input.get('criteria')).split('\n').map(s=>s.trim()).filter(Boolean)
    if(!criteria.length||criteria.length>50)return setError('Enter between one and 50 checks, one per line.')
    save('create',{title:input.get('title'),goal:input.get('goal'),criteria})
  }
  const rollup=data?.rollup
  const total=groups.reduce((n,g)=>n+g.progress.total,0)
  const done=groups.reduce((n,g)=>n+g.progress.complete,0)
  return <section className="hermes-life">
    <header><h1><Layers3 size={25}/>Hermes goals</h1><button className="action" onClick={()=>setCreate(!create)} disabled={busy||!data}><Plus size={17}/>{create?'Cancel':'New goal'}</button></header>
    <p>These are the work records used by the LifeOS ISA tool. Your personal TELOS goals stay in their own files.</p>
    {isLoading&&<p role="status">Reading this profile…</p>}
    {isError&&<p role="alert">Hermes could not open the LifeOS plugin. Enable the agent plugin for this profile and reconnect. <button onClick={()=>refetch()}>Try again</button></p>}
    {error&&<p role="alert">{error}</p>}
    {create&&<form onSubmit={submit} className="surface">
      <h2>New goal</h2>
      <label>Title<input name="title" autoFocus required maxLength={180}/></label>
      <label>What should be true when you finish?<textarea name="goal" required maxLength={2000}/></label>
      <label>Success criteria, one per line<textarea name="criteria" required rows={3}/></label>
      <button className="action" disabled={busy}>Save goal <ArrowRight size={16}/></button>
    </form>}
    {data&&<>
      <div className="metrics">{[
        ['Open goals',groups.filter(g=>g.phase!=='complete').length],['Checks complete',done+' / '+total],
        ['Sessions today',rollup.sessions],['Events today',rollup.events]
      ].map(([label,value])=><div className="surface" key={label}><span>{label}</span><strong>{value}</strong></div>)}</div>
      <div className="controls">
        <input type="search" aria-label="Search goals" placeholder="Find a goal" value={query} onChange={e=>setQuery(e.target.value)}/>
        <select value={filter} aria-label="Goal status" onChange={e=>setFilter(e.target.value)}><option value="active">Active</option><option value="complete">Completed</option><option value="all">All goals</option></select>
        <button title="Refresh goals" onClick={()=>refetch()}><RefreshCw size={15}/></button>
      </div>
      {!matches.length&&<div className="surface empty"><h2>{groups.length?'No matching goals':'No work goals yet'}</h2><p>{groups.length?'Try another search or status.':'Use New goal to define an outcome and the checks that will verify it.'}</p></div>}
      {matches.map(g=><article className="surface" key={g.id}>
        <div className="row">
          <button aria-expanded={open===g.id} onClick={()=>setOpen(open===g.id?'':g.id)}>{g.title}</button>
          <span>{g.progress.complete}/{g.progress.total}</span>
          <select aria-label={'Phase for '+g.title} value={g.phase} disabled={busy} onChange={e=>save('update',{id:g.id,phase:e.target.value})}>
            {phases.map(phase=><option key={phase} value={phase}>{phase}</option>)}
          </select>
        </div>
        <p>{g.goal}</p>
        <progress value={g.progress.complete} max={g.progress.total}/>
        {open===g.id&&<div>{g.criteria.map(c=><div key={c.id} className="criterion">
          <h3>{c.complete&&<Check size={15}/>}{c.id} · {c.text}</h3>
          {c.complete?<p>{c.evidence||'Complete'}</p>:
            <form className="row" onSubmit={e=>{e.preventDefault();const evidence=String(new FormData(e.currentTarget).get('evidence')).trim()
              save('update',{id:g.id,criterion:c.id,...(evidence?{evidence}:{})})}}>
              <input aria-label={'Evidence for '+c.id} placeholder="Evidence (optional)" name="evidence" maxLength={2000}/>
              <button className="action" disabled={busy}>Mark complete</button>
            </form>}
        </div>)}</div>}
      </article>)}
      <footer>Up to 50 recent goals · Daily event counters use UTC · {data.date} <button onClick={()=>go('/usage')}>View usage <ArrowRight size={15}/></button></footer>
    </>}
  </section>
}
