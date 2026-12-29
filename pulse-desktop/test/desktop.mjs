// Windows integration test. Requires a standalone Hermes source build, Electron,
// and a dedicated synthetic profile. Refuse to run against a normal home.
import { _electron } from 'playwright'
import {fileURLToPath} from 'node:url'
import path from 'node:path'
import fs from 'node:fs'
import assert from 'node:assert/strict'

const lab=fs.realpathSync(process.env.PULSE_LAB)
const root=fileURLToPath(new URL('../../',import.meta.url))
const profile=path.join(lab,'integration')
const repo=path.join(lab,'agent')
const desktop=path.join(repo,'apps','desktop')
const binary=path.join(lab,'electron','electron.exe')
const python=path.join(repo,'.venv','Scripts','python.exe')
const userData=path.join(lab,'desktop-data')
assert.equal(fs.readFileSync(path.join(lab,'pulse-lab.txt'),'utf8').trim(),'disposable')
for(const dir of [profile,repo,desktop,binary,python]){
  assert.ok(fs.realpathSync(dir).startsWith(lab+path.sep))
}
const person=path.join(lab,'person')
const scratch=path.join(lab,'temp')
fs.mkdirSync(scratch,{recursive:true})
const env={}
for(const [k,v] of Object.entries(process.env)){
  if(/^(SystemDrive|SystemRoot|windir|ComSpec|PATHEXT|PROCESSOR_ARCHITECTURE|ProgramFiles(\(x86\))?|ProgramData|NUMBER_OF_PROCESSORS|OS)$/i.test(k))env[k]=v
}
Object.assign(env,{
  PATH:[path.dirname(python),path.join(lab,'tools'),path.join(env.SystemRoot,'System32'),env.SystemRoot].join(path.delimiter),
  USERPROFILE:person,HOME:person,TEMP:scratch,TMP:scratch,
  LOCALAPPDATA:path.join(person,'AppData/Local'),APPDATA:path.join(person,'AppData/Roaming'),
  HERMES_HOME:profile,HERMES_DESKTOP_USER_DATA_DIR:userData,HERMES_DESKTOP_IGNORE_EXISTING:'1',
  HERMES_DESKTOP_HERMES_ROOT:repo,HERMES_DESKTOP_PYTHON:python,
  HERMES_DESKTOP_APP_NAME:'HermesPulseLab',HERMES_DESKTOP_CWD:lab,
  HERMES_DESKTOP_SKIP_QUIT_CONFIRM:'1',HERMES_DESKTOP_SKIP_PROTOCOL_REGISTRATION:'1',
  HERMES_DESKTOP_CDP_PORT:'off',GIT_NO_LAZY_FETCH:'1',PYTHONUTF8:'1',
  UV_CACHE_DIR:path.join(lab,'cache'),UV_OFFLINE:'1',HF_HUB_OFFLINE:'1',
  HTTP_PROXY:'http://127.0.0.1:1',HTTPS_PROXY:'http://127.0.0.1:1',NO_PROXY:'127.0.0.1,localhost,::1'
})
// Same discovery state as Hermes' own desktop E2E harness, plus explicit
// acceptance of this package in the test-only machine store.
fs.writeFileSync(path.join(profile,'ui-preferences.json'),JSON.stringify({
  version:1,generation:'e2e-pulse',revision:1,values:{
    'hermes.desktop.guidance.v1':JSON.stringify({firstTimeSplash:'seen',renameSplash:'not_applicable'}),
    'hermes.desktop.pluginDecisions.v2':JSON.stringify({lifeos:true})
  }
}))
// A loopback-only provider prevents onboarding prompts in this lab.
const config=path.join(profile,'config.yaml')
if(!/^model:/m.test(fs.readFileSync(config,'utf8'))){
  fs.appendFileSync(config,'\nmodel:\n  default: mock-model\n  provider: mock\nproviders:\n  mock:\n    api: http://127.0.0.1:1/v1\n    name: Mock\n    api_mode: chat_completions\n    key_env: MOCK_API_KEY\n    models:\n      mock-model: {}\n    context_length: 64000\nauxiliary:\n  title_generation:\n    enabled: false\n')
  env.MOCK_API_KEY=crypto.randomUUID()
}
const plugin=path.join(profile,'plugins/lifeos')
assert.ok(fs.realpathSync(plugin).startsWith(lab+path.sep))
fs.cpSync(path.join(root,'LifeOS/install/plugins/lifeos'),plugin,{recursive:true})
const logs=[]
const app=await _electron.launch({executablePath:binary,args:[desktop,'--disable-gpu','--disable-background-networking','--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1, EXCLUDE localhost, EXCLUDE [::1]'],cwd:desktop,env,timeout:45000})
const push=line=>logs.push(String(line).replace(/\?[^\s'"]+/g,'?[omitted]').slice(0,1000))
app.process().stdout?.on('data',push)
app.process().stderr?.on('data',push)
let page
try{
  page=await app.firstWindow({timeout:35000})
  await app.evaluate(({BrowserWindow})=>{
    for(const win of BrowserWindow.getAllWindows()){
      win.setSize(1460,1000)
      win.webContents.setBackgroundThrottling(false)
      win.hide()
    }
  })
  page.on('console',m=>{if(['error','warning'].includes(m.type())||/lifeos|plugin/i.test(m.text()))push(m.text())})
  page.on('pageerror',e=>push(e.stack))
  await page.waitForTimeout(8000)
  const nav=page.getByText('Pulse',{exact:true}).first()
  if(!await nav.isVisible()){
    await page.evaluate(()=>localStorage.setItem('hermes.desktop.pluginDecisions.v2',JSON.stringify({lifeos:true})))
    await page.reload()
  }
  await nav.waitFor({state:'visible',timeout:35000})
  await nav.click({timeout:90000})
  const frame=page.frameLocator('iframe[title="LifeOS Pulse"]')
  const routes=frame.getByLabel('All Pulse pages')
  await routes.waitFor({timeout:18000})
  await frame.locator('main').getByText(/Line of sight/i).first().waitFor({timeout:13000})
  await page.screenshot({path:path.join(lab,'native-today.png')})
  await routes.selectOption('/hermes')
  await frame.getByRole('button',{name:'New goal'}).click({timeout:14000})
  await frame.getByLabel('Title',{exact:true}).fill('Native Desktop check')
  await frame.getByLabel('What should be true').fill('Pulse writes into the lab profile')
  await frame.getByLabel('Success criteria').fill('Read from the Hermes CLI')
  await frame.getByRole('button',{name:'Save goal'}).click()
  await frame.getByText('ISC-1 · Read from the Hermes CLI').first().waitFor({timeout:10000})
  await frame.getByLabel('Evidence for ISC-1').fill('Visible in the disposable CLI')
  await frame.getByRole('button',{name:'Mark complete'}).first().click()
  await frame.getByText('Visible in the disposable CLI',{exact:true}).first().waitFor({timeout:14000})
  await page.screenshot({path:path.join(lab,'native-goals.png')})
  await routes.selectOption('/skills')
  await frame.locator('main').getByText('interview',{exact:true}).first().waitFor({timeout:15000})
  console.log('Native Desktop route, profile API, goal creation and skills passed')
} finally {
  if(page&&!page.isClosed()){
    console.log('Lab shell:',(await page.locator('body').innerText({timeout:3000}).catch(()=>'' )).replace(/\s+/g,' ').slice(0,300))
    await page.screenshot({path:path.join(lab,'native-last.png'),timeout:5000}).catch(()=>{})
  }
  fs.writeFileSync(path.join(lab,'native.log'),logs.join('\n'))
  await app.close().catch(()=>{})
}
