// Derive daily, weekly and monthly views from profile aggregates only.
const stamp=(date:Date)=>date.toLocaleDateString('sv-SE')
function totals(days:any[]){
  return days.reduce((acc,row)=>{
    acc.totalTokens+=row.tokens;acc.messages+=row.messages
    if(typeof row.cost==='number')acc.costUsd+=row.cost
    return acc
  },{totalTokens:0,costUsd:0,messages:0})
}
function group(days,key){
  const groups=new Map()
  for(const day of days){
    const name=key(day)
    if(!groups.has(name))groups.set(name,[])
    groups.get(name).push(day)
  }
  return [...groups].map(([label,rows])=>({label,...totals(rows)}))
}
export function usage(path,range,days,now=new Date()){
  const date=stamp(now)
  const start=new Date(now)
  start.setDate(start.getDate()-6)
  const today=totals(days.filter(d=>d.day===date))
  const week=totals(days.filter(d=>d.day>=stamp(start)))
  const month=totals(days.filter(d=>d.day.startsWith(date.slice(0,7))))
  if(path==='/api/usage/summary')return {
    ts:now.toISOString(),subscription:{fiveHourPct:null,sevenDayPct:null},monthUsedUsd:null,monthUsedSource:null,today,week,month,
    hasDaily:true,daysTracked:new Set(days.map(d=>d.day)).size
  }
  if(path==='/api/usage/trend'){
    return {points:group(days,d=>{
      if(range==='monthly')return d.day.slice(0,7)
      if(range!=='weekly')return d.day
      const monday=new Date(d.day+'T12:00:00')
      monday.setDate(monday.getDate()-(monday.getDay()+6)%7)
      return stamp(monday)
    })}
  }
  const total=totals(days)
  return {models:group(days,d=>d.model).map(({label,...t})=>({...t,model:label,pct:total.totalTokens?100*t.totalTokens/total.totalTokens:0}))
    .sort((a,b)=>b.totalTokens-a.totalTokens)}
}
