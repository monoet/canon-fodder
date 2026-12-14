import { role } from './schedule.mjs'
import { content, hash, orderPaths, outcome, readingSet, slug } from './vault.mjs'

export const checks = ['Grounding','Tone','Continuity','Brevity','Sources','Structure']

function paths(id, candidate) {
  const leaf = `${slug(id)}/${slug(candidate)}`
  return { inference:`02_INFERENCE/${leaf}.md`, canon:`01_CANON/${leaf}.md`, reviews:`Reviews/${leaf}` }
}

export function infer(v, id, order, candidate, claim) {
  const {inference,canon} = paths(id,candidate)
  if (v.has(canon)) throw Error('Already accepted.')
  const {proposal, response, owner} = orderPaths(v,id,order)
  if (!proposal || !role(owner).reviewers.length || outcome(v.read(response)) !== 'submitted')
    throw Error('An inference needs a submitted domain proposal.')
  return v.add(inference, `---
source: ${order}
---

# ${candidate}

[Proposal](../../${response})

## Candidate

${content(claim)}`)
}

// A review applies to the complete reading set and every preceding verdict.
// A changed premise starts a fresh chain. Existing notes remain on disk.
export function inspect(v,id,candidate) {
  const {inference,canon,reviews} = paths(id,candidate)
  if (v.has(canon)) return {state:'accepted', path:canon, statement:v.read(canon)}
  const note = v.read(inference)
  const source = /^---\nsource: (.+)\n---\n/.exec(note)?.[1]
  const {owner, proposal, response, request} = orderPaths(v,id,source)
  if (!proposal || outcome(v.read(response)) !== 'submitted' || !role(owner).reviewers.length)
    throw Error('Source is no longer a submitted proposal.')
  const marker = '\n## Candidate\n\n'
  if (!note.includes(marker)) throw Error('Missing candidate section.')
  const statement = content(note.slice(note.indexOf(marker)+marker.length))
  const chain = [...role(owner).reviewers,'prism','quill']
  const sources = [request, ...readingSet(v,id)]
  v.read(`03_PROPOSALS/${id}/seed.md`)
  let digest = hash(chain, sources.map(key => [key,v.read(key)]))
  const evidence = []
  for (const reviewer of chain) {
    const key = `${reviews}/${reviewer}-${digest.slice(0,16)}.md`
    if (!v.has(key)) return {state:'review', reviewer, key, statement, sources, evidence, revision:digest}
    const review = v.read(key)
    evidence.push(key)
    if (review.startsWith('---\nverdict: revise\n')) return {state:'revise', reviewer, key, statement, evidence}
    const header = `---\nverdict: pass\nrevision: ${digest}\n---\n`
    if (!review.startsWith(header)) throw Error(`Invalid or stale review in ${key}`)
    const reason = content(review.slice(header.length))
    if (reviewer === 'quill') validateChecks(reason)
    digest = hash(digest,key,review)
  }
  return {state:'ready', ticket:digest.slice(0,16), statement, sources, evidence}
}

function validateChecks(reason) {
  for (const label of checks) {
    if (!reason.split('\n').some(line => line.startsWith(label+' - ') && line.slice(label.length+3).trim()))
      throw Error(`Quill needs one evidence line per check, formatted "Label - evidence". Use ${checks.join(', ')}.`)
  }
}

export function review(v,id,candidate,agent,verdict,reason) {
  const status = inspect(v,id,candidate)
  if (status.state !== 'review' || status.reviewer !== agent)
    throw Error(`Cannot review as ${agent}. Current step is ${status.reviewer ?? status.state}.`)
  if (!['pass','revise'].includes(verdict)) throw Error('Choose pass or revise.')
  const text = content(reason)
  if (agent==='quill' && verdict==='pass') validateChecks(text)
  return v.add(status.key, `---
verdict: ${verdict}
revision: ${status.revision}
---

${text}`)
}

export function approve(v,id,candidate,ticket) {
  const status = inspect(v,id,candidate)
  if (status.state !== 'ready' || ticket !== status.ticket)
    throw Error('Author approval requires the current ticket after all reviews. Inspect this candidate first.')
  const {inference,canon} = paths(id,candidate)
  const links = status.evidence.map(key => `- [${key.split('/').at(-1).split('-')[0]}](../../${key})`)
  return v.add(canon, `# ${candidate}

${status.statement}

## Decision

Author approved [this inference](../../${inference}) on ${new Date().toISOString()}.
Revision ${ticket}.

${links.join('\n')}`)
}
