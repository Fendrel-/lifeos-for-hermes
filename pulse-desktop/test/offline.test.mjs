import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {usage} from '../src/usage.ts'
import {phaseFor,work} from '../src/work.ts'

test('the distributed frame is offline and includes every upstream route',()=>{
  const source=readFileSync(new URL('../../LifeOS/install/plugins/lifeos/desktop/plugin.js',import.meta.url),'utf8')
  const html=gunzipSync(Buffer.from(source.match(/const bundle = "([^"]+)"/)[1],'base64')).toString()
  assert.match(html,/connect-src 'none'/)
  assert.match(html,/form-action 'none'/)
  assert.doesNotMatch(source,/allow-same-origin/)
  const routes=JSON.parse(readFileSync(new URL('../routes.json',import.meta.url)))
  assert.equal(routes.length,62)
  for(const route of routes)assert.ok(html.includes((route==='/'?'':route)+'/page.tsx'),route)
})
test('the board uses stable record numbers and known phases',()=>{
  const entry={number:9,title:'Goal',phase:'execute',progress:{complete:1,total:2},updated_at:new Date().toISOString()}
  assert.equal(work('/api/work/card/9',{isas:[entry]}).title,'Goal')
  assert.equal(phaseFor('in-review'),'verify')
  assert.equal(phaseFor('unknown'),undefined)
})
test('usage sums only the selected period',()=>{
  const days=[{day:'2026-10-10',tokens:3,cost:null,messages:1},{day:'2026-11-10',tokens:6,cost:0.5,messages:2}]
  const got=usage('/api/usage/summary',null,days,new Date(2026,10,10,12))
  assert.equal(got.today.totalTokens,6)
  assert.equal(got.month.costUsd,0.5)
  assert.equal(got.daysTracked,2)
})
