// Rebuild the actual upstream Pulse pages as an offline, sandboxed Desktop app.
// No Next server, installer, Claude runtime, network fonts or executable downloads.
import { build } from 'esbuild'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { gzipSync } from 'node:zlib'
import { createRequire } from 'node:module'
import { createHash } from 'node:crypto'
const here = path.dirname(fileURLToPath(import.meta.url))
const root = path.dirname(here)
const pulse = path.join(root, 'upstream/LifeOS/install/LIFEOS/PULSE')
const obs = path.join(pulse, 'Observability')
const app = path.join(obs,'src/app')
const dest = path.join(root, 'LifeOS/install/plugins/lifeos/desktop')
const requireObs = createRequire(path.join(obs,'package.json'))
const read = p => fs.readFileSync(p,'utf8').replaceAll('\r\n','\n')
const entries = fs.readdirSync(app,{recursive:true}).map(s=>s.replaceAll('\\','/')).sort()
const pages = entries.filter(s=>/(^|\/)page\.tsx$/.test(s))
const routes = pages.map(s => ('/'+s.slice(0,-8)).replace(/\/$/,'')||'/')
if (!routes.includes('/telos') || !routes.includes('/today') || pages.length < 62) throw Error('Incomplete Pulse sources')
const layouts = entries.filter(s=>s.endsWith('/layout.tsx'))
const loaders = [...pages,...layouts].map(file => JSON.stringify('/'+file)+':()=>import("@/app/'+file+'")')
const logo='data:image/svg+xml;base64,'+fs.readFileSync(path.join(obs,'public/lifeos-logo.svg')).toString('base64')
const asset = (p)=>JSON.stringify(read(path.join(obs,'public',p)))
// Index the shipped documentation at build time. No filesystem access from the renderer.
const docsDir=path.join(pulse,'../DOCUMENTATION')
const shipped=[
  ['Hermes','HermesSetup','LifeOS/INSTALL.md'],
  ['Hermes','HermesContext','LifeOS/install/HERMES.md'],
  ['Hermes','HermesConstitution','LifeOS/install/LIFEOS/HERMES_CONSTITUTION.md'],
  ['Hermes','HermesAlgorithm','LifeOS/install/skills/Algorithm/SKILL.md'],
  ['Hermes','HermesInterview','LifeOS/install/skills/Interview/SKILL.md'],
  ['Hermes','HermesPulse','LifeOS/install/skills/Pulse/SKILL.md'],
]
for(const file of fs.readdirSync(docsDir,{recursive:true}).map(s=>s.replaceAll('\\','/')).sort()){
  if(!file.endsWith('.md'))continue
  const slug=file.replace(/\.md$/,'').replaceAll('/','__')
  shipped.push(['Upstream LifeOS',slug,path.relative(root,path.join(docsDir,file)).replaceAll('\\','/')])
}
const docs=shipped.map(([group,slug,filePath])=>{
  const content=read(path.join(root,filePath)).replace(/^---\r?\n[\s\S]*?\r?\n---\r?\n/,'')
  const title=(content.match(/^#\s+(.+)$/m)?.[1]||slug).trim()
  return {group,slug,title,content,filePath,category:'system-doc',wordCount:content.split(/\s+/).length,
    lastModified:null,backlinks:[],wikilinks:[...content.matchAll(/\[\[([^\]|#]+).*?\]\]/g)].map(m=>m[1])}
})
const inject = {
  name:'hermes-browser',
  setup(b) {
    b.onResolve({filter:/^next\/(navigation|dynamic|link)$/}, ({path:id})=>({path:path.join(here,'src',id.slice(5)+'.tsx')}))
    b.onResolve({filter:/^pulse-pages$/},()=>({path:'pages',namespace:'lifeos'}))
    b.onLoad({filter:/.*/,namespace:'lifeos'},()=>({
      resolveDir:obs, contents:'export const docs='+JSON.stringify(docs)+';export const loaders={'+loaders.join(',')+'};export const routes='+JSON.stringify(routes)+';export const earth='+asset('room-field/earth.json')
    }))
    b.onLoad({filter:/\.[tj]sx?$/}, ({path:file})=>{
      if(!file.startsWith(path.join(obs,'src')+path.sep))return
      const contents=read(file)
        .replace('Anthropic subscription utilization and Claude usage over time — models, tokens, and cost.', 'Hermes sessions, messages, models and tokens over the last year.')
        .replace(/<strong className="text-ash">Cost = what this usage would cost[^\n]+/, 'Costs use the totals and estimates recorded by Hermes. Unpriced sessions add no cost. Cards marked Sample show example data.')
        .replace(/No life-area dimensions populated yet\.[^\n]+/,'No measurements have been supplied for these life areas.')
        .replace('This day is invented, none of it yours. Each card tagged Sample becomes your own once its source is set up.', 'Cards marked Sample show examples. Each switches to your own data when its source is connected.')
        .replace(/\bwindow\.location\b/g,'window.pulseLocation')
        .replace(/\b(?:window\.)?history\.(pushState|replaceState|state)\b/g,'window.pulseHistory.$1')
        .replace(/(["'])\/lifeos-logo\.(svg|png)\1/g,JSON.stringify(logo))
        .replace('const res = await fetch(path,','const res = await window.pulseFetch(path,')
      return {loader:path.extname(file).slice(1),contents}
    })
  }
}
const built=await build({
  absWorkingDir:here, entryPoints:['src/main.tsx'],write:false,bundle:true,
  format:'iife',platform:'browser',target:'chrome120',outdir:'build',jsx:'automatic',
  minify:true,legalComments:'inline',metafile:true,charset:'utf8',
  define:{'process.env.NODE_ENV':'"production"','process.env.NEXT_PUBLIC_PULSE_BUILD':'""'},
  alias:{'@':path.join(obs,'src'),'pulse-samples':path.join(pulse,'samples')},
  nodePaths:[path.join(obs,'node_modules')],plugins:[inject]
})
const js=built.outputFiles.find(f=>f.path.endsWith('.js')).text
const vendorCSS=built.outputFiles.find(f=>f.path.endsWith('.css'))?.text||''
const postcss=requireObs('postcss'),tw=requireObs('tailwindcss')
const config=requireObs('tailwindcss/loadConfig')(path.join(obs,'tailwind.config.ts'))
config.content=[obs.replaceAll('\\','/')+'/src/**/*.{js,ts,jsx,tsx,mdx}',here.replaceAll('\\','/')+'/src/**/*.{ts,tsx}']
const styles=['public/pulse-typography.css','src/app/globals.css','src/app/themes.css','src/app/telos/_v7/styles.css'].map(p=>read(path.join(obs,p))).join('\n')
const sheet=await postcss([tw(config)]).process(styles,{from:path.join(obs,'src/app/globals.css')})
const css=(vendorCSS+'\n'+sheet.css+'\n'+read(path.join(here,'src/hermes.css')))
  .replace(/url\(['"]?\/fonts\/([\w.-]+)['"]?\)/g,(_,name)=>'url(data:font/woff2;base64,'+fs.readFileSync(path.join(obs,'public/fonts',name)).toString('base64')+')')
const csp="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data: blob:; font-src data:; connect-src 'none'; base-uri 'none'; form-action 'none'; frame-src 'none'"
function script(text){return '<script>'+text.replace(/<\/script/gi,'<\\/script')+'</script>'}
const html='<!doctype html><html class="dark" data-mode="dark" data-theme="halo"><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="'+csp+'"><meta name="viewport" content="width=device-width, initial-scale=1"><style>'+css+'</style></head><body class="font-sans"><div id="root"></div>'+script(read(path.join(obs,'public/room-field/astronomy.browser.min.js')))+script(js)+'</body></html>'
const bytes=gzipSync(html,{level:9})
fs.mkdirSync(dest,{recursive:true})
const code=read(path.join(here,'src/plugin.js'))
fs.writeFileSync(path.join(dest,'plugin.js'),code.replace('/* BUNDLE */',()=>JSON.stringify(bytes.toString('base64'))))
fs.writeFileSync(path.join(here,'routes.json'),JSON.stringify(routes,null,2)+'\n')
console.log(pages.length+' Pulse pages · '+bytes.length+' gzip bytes · SHA-256 '+createHash('sha256').update(bytes).digest('hex'))
