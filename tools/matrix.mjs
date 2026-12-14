// Render the weekday plans used by the runtime. Collapse repeated shifts.
import { writeFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import { contracts, roles, weekdays } from '../runtime/schedule.mjs'

const label = name => name[0].toUpperCase()+name.slice(1)
const action = slot => slot?.action_id?.split('.').at(-1).replaceAll('_',' ')
const row = cells => '| '+cells.join(' | ')+' |'
function table(headers,rows) {
  return rows.length ? [row(headers),row(headers.map(()=>'---')),...rows,''] : []
}

function dayView(day) {
  const windows = contracts.window_contract.windows.map(w=>w.id)
  const steady = []
  const rotating = []
  for (const [id,info] of Object.entries(roles)) {
    const name = '['+label(id)+'](../agents/'+id+'.md)'
    const plans = windows.map(w=>contracts.weekly_matrix.agents[id][day][w])
    const reviews = info.reviewers.map(label).join(' + ') || 'Support only'
    if (new Set(plans.map(p=>JSON.stringify(p))).size===1) {
      const {slots,comms_policy} = plans[0]
      const support = Object.values(slots).filter(s=>s.source==='pulse').map(action).join(' · ')
      steady.push(row([name,action(slots.focus_a) ?? 'Standby',action(slots.focus_b) ?? '—',support || comms_policy,reviews]))
    } else {
      const cells = plans.map(p=>Object.values(p.slots).filter(s=>s.source==='scheduled_cron').map(action).join(' · ') || 'Standby')
      rotating.push(row([name,...cells,reviews]))
    }
  }
  return [...table(['Role',...windows.map(label),'Domain review'],rotating),
    ...table(['Every shift','Primary focus','Second pass','Support','Domain review'],steady)].join('\n')
}

export function render() {
  const lines = ['# Weekly action matrix','',
    'The first table shows roles whose focus changes through the day. The second shows roles that keep the same assignment across shifts. See [shift mechanics](SHIFTS.md) for limits and fallback actions.',
    '', 'Generated from [the matrix](../routing/weekly_matrix.json) and [the roster](../routing/roles.json) with `node tools/matrix.mjs`.','']
  const groups = new Map()
  for (const day of [...weekdays.slice(1),weekdays[0]]) {
    const rows = dayView(day)
    if (!groups.has(rows)) groups.set(rows,[])
    groups.get(rows).push(label(day))
  }
  for (const [rows,names] of groups) {
    lines.push('## '+(names.length===7 ? 'Monday through Sunday' : names.join(', ')),'',rows,'')
  }
  lines.push('After domain review, Prism checks the writing and Quill checks the evidence. The author makes the [canon decision](WALKTHROUGH.md#make-the-decision).','')
  return lines.join('\n')
}

if (process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href) {
  writeFileSync(new URL('../DOCS/MATRIX.md',import.meta.url),render())
}
