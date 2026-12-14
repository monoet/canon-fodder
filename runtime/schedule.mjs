import { readFileSync } from 'node:fs'
import { getActiveWindows, resolveClockContext } from './clock.ts'
import { resolveAgentWindow, validateBootContracts } from './window_resolver.ts'

const read = file => readFileSync(new URL('../' + file, import.meta.url), 'utf8').trim()
const config = name => JSON.parse(read('routing/' + name + '.json'))
export const roles = config('roles')
export const actions = config('action_registry')
const loadouts = config('loadout_registry')
const matrix = config('weekly_matrix')
const contract = config('window_contract')
export const weekdays = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday']

export function role(id) {
  if (!Object.hasOwn(roles, id)) throw Error(`Unknown role ${id}. Choose ${Object.keys(roles).join(', ')}.`)
  return roles[id]
}

export function profile(id) {
  role(id)
  return read(`agents/${id}.md`)
}

const mapValues = (obj, fn) => Object.fromEntries(Object.entries(obj).map(([k,v]) => [k,fn(v,k)]))
function expand(agent, label) {
  const plan = matrix.plans[label]
  if (!plan) throw Error(`Unknown plan ${label} for ${agent}`)
  const slots = {}
  for (const { id } of contract.slot_contract.slots) {
    const entry = plan[id]
    const action_id = entry?.action ? `action.${agent}.${entry.action}` : null
    const source = !action_id ? 'unscheduled' : actions[action_id]?.type === 'pulse' ? 'pulse' : 'scheduled_cron'
    slots[id] = { action_id, source, mode: entry?.mode,
      fallback_action_id: entry?.fallback ? `action.${agent}.${entry.fallback}` : null }
  }
  for (const key of Object.keys(plan)) {
    if (key !== 'comms' && !Object.hasOwn(slots, key)) throw Error(`Unknown slot ${key} in ${label}`)
  }
  return { slots, comms_policy: plan.comms }
}

// The editable matrix holds named plans. Expand all weekdays in memory only.
const agents = mapValues(matrix.agents, (week, agent) => {
  role(agent)
  for (const key of Object.keys(week)) {
    if (key !== 'everyday' && !weekdays.includes(key)) throw Error(`Invalid weekday ${key}`)
  }
  return Object.fromEntries(weekdays.map(day => {
    const windows = { ...week.everyday, ...week[day] }
    const keys = contract.windows.map(w => w.id)
    if (keys.length !== Object.keys(windows).length || keys.some(k => !windows[k])) {
      throw Error(`Incomplete schedule for ${agent} on ${day}`)
    }
    return [day, mapValues(windows, label => expand(agent, label))]
  }))
})

export const contracts = {
  window_contract: contract,
  weekly_matrix: { version: 1, status: 'complete', agents },
  action_registry: { version: 1, actions: mapValues(actions, a => ({...a, handler:'markdown'})) },
  loadout_registry: { version: 1, loadouts: mapValues(loadouts, skills => ({skills})) }
}

export function check() {
  for (const [id, info] of Object.entries(roles)) {
    if (!/^[a-z]+$/.test(id) || !agents[id] || !profile(id)) throw Error(`Incomplete role ${id}`)
    if (!contract.comms_budget_matrix.standard[info.role_class]) throw Error(`Unknown class for ${id}`)
    for (const reviewer of info.reviewers) {
      if (reviewer === id || ['prism','quill'].includes(reviewer)) throw Error(`Invalid review chain for ${id}`)
      role(reviewer)
    }
  }
  for (const [id, action] of Object.entries(actions)) {
    const owner = /^action\.([a-z]+)\.[a-z_]+$/.exec(id)?.[1]
    role(owner)
    if (!['cron','pulse'].includes(action.type) || !loadouts[action.loadout]?.length)
      throw Error(`Invalid action or missing skills for ${id}`)
  }
  const {errors} = validateBootContracts(contracts)
  if (errors.length) throw Error(errors.join('\n'))
  return `${Object.keys(roles).length} roles · ${Object.keys(actions).length} actions · ${Object.keys(loadouts).length} skill sets · ${Object.keys(roles).length * 7 * contract.windows.length} weekly assignments`
}

export function shiftClock({at, window, zone, dense} = {}) {
  const now = at ? new Date(at) : new Date()
  if (!Number.isFinite(+now) || (at && !/(Z|[+-]\d\d:\d\d)$/i.test(at))) throw Error('Use an ISO timestamp with a zone for --at.')
  const window_contract = structuredClone(contract)
  if (zone) window_contract.clock_policy.timezone = zone
  if (dense) window_contract.window_density.mode = 'high'
  const windows = getActiveWindows(window_contract)
  if (window && !windows.some(w => w.id === window)) throw Error(`Choose a window from ${windows.map(w=>w.id).join(', ')}`)
  const clock = resolveClockContext(window_contract, {now, logical_window_id: window})
  return {clock, date:clock.date, window_contract}
}

export function assignment(id, context, override) {
  const info = role(id)
  const {clock, window_contract} = context
  const key = `action.${id}.${override}`
  if (override && !Object.hasOwn(actions,key)) throw Error(`Unknown action ${key}`)
  const dispatch_queue = override ? { version:1, invocations:[{
    invocation_id:'manual', agent_id:id, trigger:'on_demand', mode:'override', action_id:key,
    target_slot_id:'focus_a', requested_by:'author', requested_at:clock.now_iso,
    priority:'high', status:'running'
  }]} : null
  const result = resolveAgentWindow({ ...contracts, window_contract, agent_id:id, runtime_state:null,
    policy:{ missing_coverage:'fail_hard' }, clock_context:clock, dispatch_queue })
  const mode = window_contract.window_density.mode
  const budget = window_contract.comms_budget_matrix[mode][info.role_class]
  const slots = result.slots.filter(s => s.should_execute).map(s => {
    const skills = loadouts[actions[s.action_id].loadout]
    const limit = s.role === 'support' ? budget[s.slot_id] : undefined
    return { ...s, skills, limit }
  })
  return { ...result, slots }
}

export function instructions(plan) {
  return plan.slots.map(s => {
    const action = s.action_id.split('.').at(-1)
    const fallback = s.fallback_action_id?.split('.').at(-1)
    const conditions = [
      s.mode, s.resolved_source === 'on_demand_override' && 'requested by author',
      fallback && fallback !== action && `if blocked try ${fallback}`,
      s.gating_policy && 'only after a concrete focus result',
      s.limit === 0 ? 'local only' : s.limit && `at most ${s.limit} local handoff(s)`
    ].filter(Boolean)
    return `- **${s.slot_id}**  ${action}${conditions.length ? ' ('+conditions.join(', ')+')' : ''}\n  Skills — ${s.skills.join(', ')}`
  }).join('\n')
}
