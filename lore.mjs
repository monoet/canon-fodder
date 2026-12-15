#!/usr/bin/env node
import { readFileSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
import { parseArgs } from 'node:util'
import { assignment, check, instructions, profile, roles, shiftClock } from './runtime/schedule.mjs'
import { openVault, orders, prompt, reply, seed, shift, slug } from './runtime/vault.mjs'
import { approve, infer, inspect, review } from './runtime/review.mjs'
import { demo } from './examples/demo.mjs'

const help = `Canon Fodder · files in ./vault

  node lore.mjs demo
  node lore.mjs check
  node lore.mjs matrix [--roles meridian,briar] [--window dawn]
  node lore.mjs init
  node lore.mjs seed THREAD "Idea"
  node lore.mjs shift THREAD [options] [-- PROGRAM ARG...]
  node lore.mjs status THREAD
  node lore.mjs prompt THREAD ORDER
  node lore.mjs reply THREAD ORDER "Contribution"
  node lore.mjs defer THREAD ORDER "Missing input"
  node lore.mjs infer THREAD ORDER CANDIDATE "Claim"
  node lore.mjs inspect THREAD CANDIDATE
  node lore.mjs review THREAD CANDIDATE ROLE pass|revise "Evidence"
  node lore.mjs canon THREAD CANDIDATE --approve TICKET

Use - instead of quoted text to read UTF-8 from stdin.
Shift options include --roles, --window, --zone, --dense, --at and --action.
Without PROGRAM a shift only issues local Markdown assignments.`

function work(v, thread, job, program) {
  if (!program.length || !['issued','pending'].includes(job.state)) return job.state
  // A writer is explicitly supplied by the operator, never loaded from the vault.
  const child = spawnSync(program[0],program.slice(1),{
    input:prompt(v,thread,job.order), encoding:'utf8', shell:false, windowsHide:true,
    timeout:180000, maxBuffer:1024*1024
  })
  if (child.error || child.status !== 0 || !child.stdout?.trim()) {
    throw Error(`Writer failed on ${job.order} (${child.error?.code ?? child.status}). No reply recorded. Retry this shift.`)
  }
  const deferred = /^DEFER\b/i.test(child.stdout.trim())
  reply(v,thread,job.order,child.stdout,deferred)
  return deferred ? 'deferred' : 'submitted'
}

function main(args) {
  const split = args.indexOf('--')
  const program = split === -1 ? [] : args.slice(split+1)
  const string = {type:'string'}
  const {values,positionals} = parseArgs({
    args:split === -1 ? args : args.slice(0,split), allowPositionals:true,
    options:{window:string,roles:string,at:string,zone:string,action:string,approve:string,
      dense:{type:'boolean'},help:{type:'boolean',short:'h'}}
  })
  const [cmd,id,a,b,c,d] = positionals
  if (values.help || !cmd || cmd === 'help') return help
  if (split !== -1 && (cmd !== 'shift' || !program.length)) throw Error('Only shift accepts -- PROGRAM ARG...')
  const counts = {demo:0, check:0, init:0, matrix:0, seed:2, shift:1, status:1, prompt:2, reply:3,
    defer:3, infer:4, inspect:2, review:5, canon:2}
  if (!Object.hasOwn(counts,cmd) || positionals.length !== counts[cmd]+1) throw Error(help)
  for (const key of Object.keys(values)) {
    if (key === 'approve' ? cmd !== 'canon' : !['shift','matrix'].includes(cmd)) throw Error(`Unexpected --${key} for ${cmd}`)
    if (!values[key]) throw Error(`Missing value for --${key}`)
  }
  const text = s => s === '-' ? readFileSync(0,'utf8') : s
  const v = openVault('vault')
  switch (cmd) {
    case 'check': return check()
    case 'demo': return demo()
    case 'init': return v.init()
    case 'seed': return seed(v,id,text(a))
    case 'matrix': {
      const context = shiftClock(values)
      const ids = values.roles?.split(',') ?? Object.keys(roles)
      if (values.action && ids.length!==1) throw Error('Pick one role for --action.')
      if (!context.clock.window) return 'Rest period. No assignments.'
      return [`${context.date} · ${context.clock.day} · ${context.clock.window} · ${context.clock.timezone}`,
        ...ids.map(agent => {
          const plan = assignment(agent,context,values.action)
          return `${agent} · ${roles[agent].title} · ${plan.comms_policy}\n${instructions(plan)}`
        })].join('\n\n')
    }
    case 'shift': {
      const jobs = shift(v,id,values)
      if (!jobs.length) return 'Rest period. No assignments.'
      for (const job of jobs) {
        const state = work(v,id,job,program)
        console.log(`${job.order}  ${state}  ${job.request}`)
      }
      return
    }
    case 'status': {
      v.read(`03_PROPOSALS/${slug(id)}/seed.md`)
      return [...orders(v,id).map(o => `${o.order}  ${o.state}`),
        ...v.list(`02_INFERENCE/${id}`).map(key=>{
          const candidate = key.split('/').at(-1).slice(0,-3)
          const status = inspect(v,id,candidate)
          return `${candidate}  ${status.state} ${status.reviewer ?? ''}`
        })].join('\n') || 'Seed recorded. No assignments yet.'
    }
    case 'prompt': return prompt(v,id,a)
    case 'reply': case 'defer': return reply(v,id,a,text(b),cmd==='defer')
    case 'infer': return infer(v,id,a,b,text(c))
    case 'review': return review(v,id,a,b,c,text(d))
    case 'canon': return approve(v,id,a,values.approve)
    case 'inspect': {
      const s = inspect(v,id,a)
      const lines = [s.statement,'',`State — ${s.state}`]
      if (s.state === 'review') lines.push(profile(s.reviewer))
      if (s.state === 'revise') lines.push('Revise the inference before requesting another review.')
      for (const key of [...(s.sources ?? []), ...(s.evidence ?? [])]) {
        lines.push(`\n## ${key}\n\n${v.read(key)}`)
      }
      if (s.ticket) lines.push(`Author approval ticket — ${s.ticket}`)
      return lines.join('\n')
    }
  }
}

try {
  const result = main(process.argv.slice(2))
  if (result) console.log(result)
} catch (err) {
  console.error(err.code === 'EEXIST' ? 'That note already exists. Its contents were preserved.' : err.message)
  process.exitCode = 1
}
