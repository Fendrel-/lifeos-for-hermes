import {build} from 'esbuild'
import {chromium} from 'playwright'
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs'
import {spawn} from 'node:child_process'
import readline from 'node:readline'
import {fileURLToPath} from 'node:url'
import path from 'node:path'
import assert from 'node:assert/strict'
const here=fileURLToPath(new URL('../',import.meta.url))
const root=path.dirname(here)
const output=process.env.PULSE_REPORT
if(output)mkdirSync(output,{recursive:true})
const all=JSON.parse(readFileSync(path.join(here,'routes.json'),'utf8'))
const routes=process.argv.length>2?process.argv.slice(2):['/today','/hermes',...all.filter(p=>p!=='/today')]
const app=path.join(root,'upstream/LifeOS/install/LIFEOS/PULSE/Observability')
const plugin=path.join(root,'LifeOS/install/plugins/lifeos/desktop/plugin.js')
const js=await build({stdin:{contents:`
  import React from 'react'
  import {createRoot} from 'react-dom/client'
  import plugin from 'desktop-plugin'
  const storage={
    get:(k,d)=>JSON.parse(localStorage.getItem(k)??JSON.stringify(d)),
    set:(k,v)=>localStorage.setItem(k,JSON.stringify(v)),
    remove:k=>localStorage.removeItem(k)}
  const ctx={
    storage,rest:(url,options)=>window.backend(url,options),
    registerMany(rows){
      if(!rows.find(r=>r.area==='nav'&&r.data.path==='/pulse'))throw Error('Pulse nav missing')
      const entry=rows.find(r=>r.area==='route'&&r.data.path==='/pulse')
      createRoot(document.getElementById('app')).render(React.createElement(React.StrictMode,{},entry.render()))
    }
  }
  if(plugin.id!=='lifeos')throw Error('Desktop ID must match agent plugin')
  plugin.register(ctx)
`,resolveDir:here},bundle:true,write:false,platform:'browser',format:'iife',define:{'process.env.NODE_ENV':'"production"'},
  alias:{'desktop-plugin':plugin},nodePaths:[path.join(app,'node_modules')],
  plugins:[{name:'sdk',setup(b){
    b.onResolve({filter:/^@hermes\/plugin-sdk$/},()=>({path:'sdk',namespace:'test'}))
    b.onLoad({filter:/.*/,namespace:'test'},()=>({contents:'export const ROUTES_AREA="route",SIDEBAR_NAV_AREA="nav"'}))
  }}]})
const browser=await chromium.launch({headless:true})
const page=await browser.newPage({viewport:{width:1440,height:940},reducedMotion:'reduce'})
const errors=[],external=[],report=[],calls=[]
let current='boot'
page.on('pageerror',e=>errors.push([current,String(e.stack||e).slice(0,650)]))
page.on('console',m=>{if(m.type()==='error')errors.push([current,m.text().slice(0,300)])})
const base='https://desktop.test/'
await page.route('**/*',route=>{
  const url=route.request().url()
  if(url===base)return route.fulfill({contentType:'text/html',body:'<!doctype html><style>html,body,#app{width:100%;height:100%;margin:0}</style><div id="app"></div>'})
  external.push([current,url.slice(0,130)])
  return route.abort()
})
page.setDefaultTimeout(11000)
let rpc
if(process.env.PULSE_PYTHON){
  rpc=spawn(process.env.PULSE_PYTHON,[path.join(here,'test','api_runner.py')],{stdio:['pipe','pipe','inherit'],env:{...process.env,PYTHONUTF8:'1'}})
  const queue=[]
  readline.createInterface({input:rpc.stdout}).on('line',line=>{
    const result=JSON.parse(line),promise=queue.shift()
    if(result.error)promise.reject(Error(result.error))
    else promise.resolve(result.body)
  })
  rpc.on('exit',()=>{for(const p of queue)p.reject(Error('API exited'))})
  rpc.send=(url,options)=>new Promise((resolve,reject)=>{
    queue.push({resolve,reject})
    rpc.stdin.write(JSON.stringify({url,options})+'\n')
  })
}
await page.exposeFunction('backend',async(url,options)=>{
  calls.push(url)
  if(rpc)return await rpc.send(url,options)
  if(url==='/overview')return {isas:[],rollup:{events:0,blocks:[],commits:0,sessions:0},date:'2026-01-01'}
  if(url==='/pulse/catalog')return {skills:[],total:0}
  if(url==='/pulse/telos')return {configured:false}
  if(url==='/pulse/activity')return {days:[],models:[],tools:[]}
  throw Error('No fixture for '+url)
})
async function launch(){
  await page.goto(base)
  await page.addScriptTag({content:js.outputFiles[0].text})
  const frame=page.frameLocator('iframe')
  await frame.locator('main#content').waitFor({timeout:7000})
  const child=page.frames().find(f=>f.parentFrame()===page.mainFrame())
  assert.equal(await child.evaluate(()=>self.origin),'null')
  await child.evaluate(()=>{
    window.probes=[]
    const saved=window.pulseFetch
    window.pulseFetch=window.fetch=async(input,init)=>{
      const res=await saved(input,init)
      if(!res.ok)window.probes.push([String(input).split('?')[0],res.status])
      return res
    }
  })
  return frame
}
try{
  let frame=await launch()
  for(const route of routes){
    current=route
    try{
      await frame.getByLabel('All Pulse pages').selectOption(route,{timeout:3000})
      const expected={'/memory':'/memory/graph','/home-security':'/house'}[route]||route
      await frame.locator('main[data-path="'+expected+'"]').waitFor({state:'attached',timeout:3500})
      await page.waitForTimeout(Number(process.env.PULSE_DELAY||310))
      const details=await frame.locator('main').evaluate(el=>({
        text:el.innerText.trim().replace(/\s+/g,' ').slice(0,200),length:el.innerText.length,
        width:document.body.scrollWidth,height:el.offsetHeight,failed:window.probes.splice(0)
      }),{},{timeout:1600})
      if(route==='/home-security')assert.equal(await frame.locator('main').evaluate(()=>window.pulseLocation.hash),'#cameras')
      report.push({route,...details})
      if(details.failed.length)throw Error('Unhandled request: '+JSON.stringify(details.failed))
      if(!details.length && !await frame.locator('main canvas,main svg').count())throw Error('Empty page '+route)
      if(output && (process.env.PULSE_CAPTURE==='all'||['/today','/hermes','/skills','/telos','/work','/usage'].includes(route))){
        await page.screenshot({path:path.join(output,route.slice(1).replaceAll('/','-')+'.png'),timeout:5000})
      }
    }catch(e){
      errors.push([route,e.message.slice(0,200)])
      frame=await launch()
    }
  }
  if(rpc && process.env.PULSE_FIXTURES==='1'){
    current='workflows'
    const navigate=async path=>{
      await frame.getByLabel('All Pulse pages').selectOption(path)
      await frame.locator('main[data-path="'+path+'"]').waitFor({state:'attached'})
    }
    const content=frame.locator('main')
    await navigate('/telos')
    await content.getByText(/learn watercolor/i).filter({visible:true}).first().waitFor({timeout:6500})
    await content.getByText(/frame a landscape/i).filter({visible:true}).first().waitFor({timeout:6500})
    assert.doesNotMatch(await content.innerText(),/Make useful, calm things|sketch in progress/i)
    await navigate('/skills')
    await content.getByText('example',{exact:true}).first().click({timeout:6000})
    await content.getByText(/Example skill/).filter({visible:true}).first().waitFor({timeout:6500})
    await navigate('/usage')
    await content.getByText(/fixture-model/).filter({visible:true}).first().waitFor({timeout:7000})
    await navigate('/hermes')
    await frame.getByRole('button',{name:'New goal'}).click()
    await frame.getByLabel('Title',{exact:true}).fill('Document the swatches')
    await frame.getByLabel('What should be true').fill('Make a reproducible color chart')
    await frame.getByLabel('Success criteria').fill('Check the labels\nSecond review')
    await frame.getByRole('button',{name:'Save goal'}).click()
    await frame.getByLabel('Evidence for ISC-1').fill('Independent check')
    await frame.getByRole('button',{name:'Mark complete'}).first().click()
    await content.getByText('Independent check',{exact:true}).waitFor({timeout:5000})
    const phase=frame.getByLabel('Phase for Document the swatches')
    await phase.selectOption('verify')
    await page.waitForTimeout(500)
    assert.equal(await phase.inputValue(),'verify')
    await navigate('/today')
    await content.getByText('Second review',{exact:true}).first().waitFor({timeout:5000})
    await navigate('/work')
    await content.getByText('Backlog',{exact:false}).first().click({timeout:5000})
    await content.getByText('Document the swatches',{exact:false}).filter({visible:true}).first().waitFor({timeout:5000})
    await navigate('/docs')
    await content.getByText('Hermes',{exact:true}).first().waitFor({timeout:5000})
    await frame.getByTitle('Go back').click()
    await frame.locator('main[data-path="/work"]').waitFor({timeout:4000})
    await frame.getByTitle('Go forward').click()
    await frame.locator('main[data-path="/docs"]').waitFor({timeout:4000})
    current='observer'
    await frame.getByTitle('Toggle observer mode',{exact:true}).click()
    await frame.getByText('Observer · examples only',{exact:true}).waitFor({timeout:6500})
    const callCount=calls.length
    await navigate('/hermes')
    assert.match(await content.innerText(),/records are hidden/)
    await navigate('/telos')
    await content.getByText(/Make useful, calm things/i).filter({visible:true}).first().waitFor({timeout:6500})
    assert.doesNotMatch(await content.innerText(),/watercolor|Explore colors/)
    assert.equal(calls.length,callCount,'Observer view contacted private API')
    console.log('TELOS, skills, usage, create, evidence, phase, Today, Work, history, observer isolation passed')
  }
}catch(e){
  if(output){
    await page.screenshot({path:path.join(output,'failure.png'),timeout:5000}).catch(()=>{})
    console.error('Failure at '+current, (await page.frameLocator('iframe').locator('main').innerText({timeout:1000}).catch(()=>'' )).slice(0,250))
  }
  throw e
}finally{
  await browser.close()
  rpc?.stdin.end()
  if(output)writeFileSync(path.join(output,'result.json'),JSON.stringify({report,errors,external,calls},null,2))
  console.log(report.length+'/'+routes.length+' routes · '+errors.length+' errors · '+external.length+' network attempts · '+calls.length+' plugin calls')
  if(errors.length)console.log(JSON.stringify(errors.slice(0,5)))
  if(external.length)console.log(JSON.stringify(external.slice(0,3)))
}
assert.deepEqual(errors,[])
assert.deepEqual(external,[])
assert.equal(report.length,routes.length)
