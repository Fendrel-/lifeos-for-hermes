import {ready,request} from './bridge'
import {setObserverExpected} from '@/lib/api'
import './adapter'
import React,{lazy,Suspense,useState,useEffect} from 'react'
import {createRoot} from 'react-dom/client'
import {go,step,usePathname} from './navigation'
import {routes,loaders} from 'pulse-pages'
import {applyChoice,readChoice,STORAGE_KEY} from '@/lib/themes'
import {Providers} from '@/app/providers'
import RoomField from '@/components/theme/RoomField'
import AppHeader from '@/components/AppHeader'
import ObserverScope from '@/components/ObserverScope'
import ObserverBoundary from '@/components/ObserverBoundary'
import AchillesBanner from '@/components/AchillesBanner'
import CommandPalette from '@/components/palette/CommandPalette'
import {ModuleGate} from '@/components/ModuleGate'
import {Workspace} from './workspace'
import {privateView} from './adapter'
import {ChevronLeft,ChevronRight,RefreshCw,Layers3,X} from 'lucide-react'

const pages = Object.fromEntries(Object.entries(loaders).map(([path,load])=>[path,lazy(load)]))
function Outlet({path}){
  if(path==='/hermes') return privateView()?<p className="desktop-empty">Hermes records are hidden in observer mode.</p>:<Workspace/>
  const prefix=path==='/'?'':path
  const Page=pages[prefix+'/page.tsx']
  if(!Page)return <div className="desktop-empty">This link needs a separate service. <button onClick={()=>go('/today')}>Go to Today</button></div>
  let node=<Page/>
  let parent=prefix
  while(parent){
    const Layout=pages[parent+'/layout.tsx']
    if(Layout)node=<Layout>{node}</Layout>
    parent=parent.slice(0,parent.lastIndexOf('/'))
  }
  return node
}
const name=path=>path==='/'?'Home':path==='/telos'?'TELOS':path.slice(1).replaceAll('/',' / ').replaceAll('-',' ').replace(/\b\w/g,c=>c.toUpperCase())
function DesktopBar({path}){
  const [nav,setNav]=useState({back:false,forward:false})
  const [text,setText]=useState('')
  const [notice,setNotice]=useState('')
  useEffect(()=>{
    const events={'pulse-navigate':e=>{setNav(e.detail);setNotice('')},'pulse-link':e=>setText(e.detail),'pulse-notice':e=>setNotice(e.detail)}
    for(const [key,fn] of Object.entries(events))window.addEventListener(key,fn)
    return ()=>{for(const [key,fn] of Object.entries(events))window.removeEventListener(key,fn)}
  },[])
  const native=['/hermes','/skills','/hooks'].includes(path)
  return <>
    <nav className="desktop-bar" aria-label="Pulse navigation">
      <button title="Go back" disabled={!nav.back} onClick={()=>step(-1)}><ChevronLeft size={17}/></button>
      <button title="Go forward" disabled={!nav.forward} onClick={()=>step(1)}><ChevronRight size={17}/></button>
      <select aria-label="All Pulse pages" value={path} onChange={e=>go(e.target.value)}>
        <option value="/hermes">Hermes goals</option>
        {routes.map(p=><option key={p} value={p}>{name(p)}</option>)}
      </select>
      <button className="desktop-goals" onClick={()=>go('/hermes')}><Layers3 size={15}/> Hermes goals</button>
      <span style={{flex:1}}/>
      <span className="desktop-origin">{privateView()?'Observer · examples only':native?'Hermes profile':'Hermes · sample cards labeled'}</span>
      <button title="Reload Pulse" onClick={()=>request('reload')}><RefreshCw size={15}/></button>
    </nav>
    {notice&&<div className="desktop-notice" role="status">{notice}<button aria-label="Dismiss" onClick={()=>setNotice('')}><X size={16}/></button></div>}
    {text&&<div className="desktop-scrim" onClick={()=>setText('')}><section role="dialog" aria-label="Copy text" onClick={e=>e.stopPropagation()}><button aria-label="Close" onClick={()=>setText('')}><X size={18}/></button><h2>Copy text</h2><p>Press Ctrl+C or ⌘C to copy. Links and prompts stay here until you choose to use them.</p><textarea readOnly autoFocus onFocus={e=>e.target.select()} value={text}/></section></div>}
  </>
}
function App(){
  const path=usePathname()
  return <>
    <a href="#content" className="sr-only focus:not-sr-only">Skip to content</a>
    <RoomField/>
    <div data-room-instrument="">
      <Providers>
        <DesktopBar path={path}/>
        <AchillesBanner/><AppHeader/><ObserverScope/><CommandPalette/>
        <main id="content" tabIndex={-1} data-path={path} className="min-h-screen max-w-[1920px] mx-auto w-full overflow-x-hidden relative focus:outline-none">
          <ObserverBoundary key={path} variant="page"><ModuleGate>
            <Suspense fallback={<div className="desktop-empty">Loading Pulse…</div>}><Outlet path={path}/></Suspense>
          </ModuleGate></ObserverBoundary>
        </main>
      </Providers>
    </div>
  </>
}
ready.then(()=>{
  const choice=readChoice(localStorage.getItem(STORAGE_KEY))
  applyChoice(choice.theme,choice.mode)
  setObserverExpected(privateView())
  if(privateView())document.documentElement.classList.add('observer-active')
  createRoot(document.getElementById('root')!).render(<App/>)
})
