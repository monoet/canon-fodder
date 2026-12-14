import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, rmSync, appendFileSync, readdirSync, existsSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
import { dirname, join, resolve } from 'node:path'
import { tmpdir } from 'node:os'
import { fileURLToPath } from 'node:url'
import { openVault, orders, prompt, reply, seed, shift } from '../runtime/vault.mjs'
import { approve, infer, inspect, review } from '../runtime/review.mjs'
import { sample, demo } from '../examples/demo.mjs'

const at='2026-01-05T09:00Z'
const id='ferry'
const topic='mail'
function temp(t) {
  const parent = resolve(tmpdir())
  const dir = mkdtempSync(join(parent,'lore-shift-test-'))
  t.after(()=>{ if (dirname(dir)===parent) rmSync(dir,{recursive:true,force:true}) })
  return dir
}
function setup(t) {
  const dir = temp(t)
  const v = openVault(dir)
  v.init()
  seed(v,id,sample.idea)
  const [job] = shift(v,id,{at,roles:'meridian'})
  return {v,dir,order:job.order}
}
function proposal(t) {
  const fixture = setup(t)
  const {v,order} = fixture
  const source = reply(v,id,order,sample.route)
  const inference = infer(v,id,order,topic,sample.claim)
  return {...fixture,source,inference}
}
function ready(v) {
  const peer = review(v,id,topic,'briar','pass','A courier can reach the slot.')
  review(v,id,topic,'prism','pass','The water level can be read at a glance.')
  review(v,id,topic,'quill','pass',sample.evidence)
  return {peer,ticket:inspect(v,id,topic).ticket}
}

test('a repeated shift survives restart and includes earlier work in the next prompt', t=>{
  const {dir,v,order} = setup(t)
  assert.equal(shift(openVault(dir),id,{at,roles:'meridian'})[0].state,'pending')
  assert.throws(()=>shift(v,id,{at,roles:'meridian',action:'area_inference_pass'}),/different assignment/)
  reply(v,id,order,'Only the north stairs drain.')
  assert.equal(shift(v,id,{at,roles:'meridian'})[0].state,'submitted')
  const [other] = shift(v,id,{at,roles:'briar'})
  assert.match(prompt(v,id,other.order),/north stairs/)
  assert.equal(orders(v,id).length,2)
  assert.throws(()=>reply(v,id,order,'overwrite'),{code:'EEXIST'})
  assert.throws(()=>seed(v,id,'overwrite'),{code:'EEXIST'})
  assert.deepEqual(shift(v,id,{at:'2026-01-06T02:00Z'}),[])
  assert.throws(()=>seed(v,'../outside','oops'),/ID/)
  assert.throws(()=>reply(v,id,'../../escape','oops'),/order/)
  assert.throws(()=>reply(v,id,other.order,'  '),/non-empty/)
})

test('deferred, support and coordination responses cannot enter inference', t=>{
  const {v,order} = setup(t)
  reply(v,id,order,'Missing tide time',true)
  assert.throws(()=>infer(v,id,order,topic,'test'),/submitted/)
  for (const job of shift(v,id,{at,roles:'baton,quill,gauge,prism,kestrel,beacon'})) {
    reply(v,id,job.order,'A local observation')
    assert.throws(()=>infer(v,id,job.order,topic,'test'),/submitted/)
  }
})

test('peer, craft and archive checks precede the author decision', t=>{
  const {v} = proposal(t)
  assert.throws(()=>approve(v,id,topic,'yes'),/approval/)
  assert.throws(()=>review(v,id,topic,'prism','pass','Too early'),/Cannot review/)
  assert.throws(()=>review(v,id,topic,'meridian','pass','Self review'),/Cannot review/)
  review(v,id,topic,'briar','pass','Habitat works.')
  review(v,id,topic,'prism','pass','Physical consequence.')
  assert.throws(()=>review(v,id,topic,'quill','pass','Seems fine'),/evidence line/)
  review(v,id,topic,'quill','pass',sample.evidence)
  const {ticket} = inspect(v,id,topic)
  assert.throws(()=>approve(v,id,topic,'wrong'),/approval/)
  assert.equal(v.list('01_CANON',true).length,0)
  const path = approve(v,id,topic,ticket)
  assert.ok(v.read(path).includes(sample.claim))
  assert.ok(!v.read(path).includes(sample.route))
  assert.equal(inspect(v,id,topic).state,'accepted')
  assert.throws(()=>approve(v,id,topic,ticket),/approval/)
})

test('revision feedback survives and blocks the unchanged inference',t=>{
  const {v,dir,inference}=proposal(t)
  const key = review(v,id,topic,'briar','revise','Locate the mailbox first.')
  assert.equal(inspect(v,id,topic).state,'revise')
  assert.throws(()=>review(v,id,topic,'briar','pass','ignored'),/Cannot review/)
  appendFileSync(join(dir,inference),'On the lower landing.\n')
  assert.equal(inspect(v,id,topic).reviewer,'briar')
  assert.match(v.read(key),/Locate the mailbox/)
})

for (const field of ['inference','source','peer','brief','canon']) {
  test(`a change to ${field} invalidates the approval ticket`,t=>{
    const {v,dir,source,inference}=proposal(t)
    const {ticket,peer} = ready(v)
    if (field==='canon') v.add('01_CANON/elsewhere.md','An earlier landing exists.')
    else appendFileSync(join(dir,{source,inference,peer,brief:'World.md'}[field]),'New information.\n')
    assert.throws(()=>approve(v,id,topic,ticket),/approval/)
    assert.equal(inspect(v,id,topic).reviewer,field==='peer' ? 'prism':'briar')
  })
}

test('CLI writer failure leaves an open order, retry writes once and DEFER stays separate',t=>{
  const cwd=temp(t)
  const script=fileURLToPath(new URL('../lore.mjs', import.meta.url))
  function run(...args) {
    const result = spawnSync(process.execPath,[script,...args],{cwd,encoding:'utf8',windowsHide:true})
    return [result.status,result.stdout+result.stderr]
  }
  assert.equal(run('init')[0],0)
  assert.equal(run('seed',id,sample.idea)[0],0)
  const args=['shift',id,'--roles','briar','--at',at,'--',process.execPath,'-e']
  assert.equal(run(...args,'process.exit(9)')[0],1)
  assert.match(run('status',id)[1],/pending/)
  assert.match(run(...args,"console.log('DEFER Need a route')")[1],/deferred/)
  assert.match(run(...args,'process.exit(9)')[1],/deferred/)
  args[3]='meridian'
  assert.match(run(...args,"console.log(require('fs').readFileSync(0,'utf8').includes('Need a route') ? 'The path turns.' : '')")[1],/submitted/)
  assert.match(run(...args,'process.exit(9)')[1],/submitted/)
  assert.equal(readdirSync(join(cwd,'vault/01_CANON')).length,0)
  assert.equal(existsSync(join(cwd,'vault/03_PROPOSALS/ferry/2026-01-05-dawn-meridian.md')),true)
})

test('a sibling proposal or inference changes the review reading set',t=>{
  const {v} = proposal(t)
  const {ticket} = ready(v)
  const [other] = shift(v,id,{at,roles:'briar'})
  assert.equal(inspect(v,id,topic).ticket,ticket)
  reply(v,id,other.order,'The landing was demolished.')
  assert.throws(()=>approve(v,id,topic,ticket),/approval/)
  const newTicket = ready(v).ticket
  infer(v,id,other.order,'other','There is no landing now.')
  assert.throws(()=>approve(v,id,topic,newTicket),/approval/)
  assert.equal(inspect(v,id,topic).reviewer,'briar')
})

test('the offline example takes one claim all the way through',()=>{
  assert.ok(demo().includes('CANON     '+sample.claim))
})
