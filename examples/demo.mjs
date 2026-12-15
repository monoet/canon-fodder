import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { openVault, reply, seed, shift } from '../runtime/vault.mjs'
import { approve, infer, inspect, review } from '../runtime/review.mjs'

export const sample = {
  idea:'The ferry delivers tomorrow’s letters at low tide.',
  route:'The old landing is reachable on foot only at low tide. Put the mail slot under the high-water line. A late reader has to wait.',
  person:'The postmaster dries each envelope on a warm plate. She will tell you who sent it, but never when.',
  quest:'Let the player deliver a warning now or wait for the tide to cover the slot. On the return trip, the sender asks for the unopened letter.',
  claim:'At high tide the river covers the mail slot. Readers must wait until the water falls.',
  evidence:[
    'Grounding - The landing and its slot are both in the route proposal.',
    'Tone - An everyday inconvenience leaves the time anomaly unexplained.',
    'Continuity - No established crossing or delivery rule conflicts.',
    'Brevity - Two sentences give a condition and its effect.',
    'Sources - The author supplied the tide. The cartographer proposed the slot.',
    'Structure - A location, visible state change and return condition are specified.'
  ].join('\n')
}

// Use the same file and review APIs as an ordinary shift. All prose is prewritten.
export function demo() {
  const parent = resolve(tmpdir())
  const root = mkdtempSync(join(parent,'canon-fodder-demo-'))
  try {
    const v = openVault(root)
    const id = 'ferry'
    const candidate = 'mail-slot'
    v.init()
    seed(v,id,sample.idea)
    const [map,people,quest] = shift(v,id,{at:'2026-01-05T08:00:00Z',roles:'meridian,briar,spindle'})
    reply(v,id,map.order,sample.route)
    reply(v,id,people.order,sample.person)
    reply(v,id,quest.order,sample.quest)
    infer(v,id,map.order,candidate,sample.claim)
    review(v,id,candidate,'briar','pass','A courier can visit at low tide and dry the letters indoors.')
    review(v,id,candidate,'prism','pass','A wet slot makes time pressure visible without an explanation.')
    review(v,id,candidate,'quill','pass',sample.evidence)
    const {ticket} = inspect(v,id,candidate)
    const key = approve(v,id,candidate,ticket)
    return [
      'CANON FODDER    /    Offline rehearsal with prewritten replies and a simulated author decision.',
      'SEED      '+sample.idea,
      'MERIDIAN  '+sample.route,
      'BRIAR     '+sample.person,
      'SPINDLE   '+sample.quest,
      'INFERENCE '+sample.claim,
      'REVIEW    Briar → Prism → Quill → author',
      'CANON     '+v.read(key).split('\n\n')[1],
      'The warning and the postmaster remain proposals. Your vault was untouched.'
    ].join('\n\n')
  } finally {
    if (dirname(root) === parent) rmSync(root,{recursive:true,force:true})
  }
}
