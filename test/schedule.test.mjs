import { readFileSync } from 'node:fs'
import { render } from '../tools/matrix.mjs'
import test from 'node:test'
import assert from 'node:assert/strict'
import { assignment, check, contracts, instructions, roles, shiftClock } from '../runtime/schedule.mjs'
import { validateBootContracts, resolveAgentWindow } from '../runtime/window_resolver.ts'
import { getActiveWindows, resolveWindowForMinute } from '../runtime/clock.ts'

test('published matrix agrees with the live plans',()=>{
  assert.equal(readFileSync(new URL('../DOCS/MATRIX.md',import.meta.url),'utf8').replaceAll('\r\n','\n'),render())
})

const at = '2026-01-05T09:00Z'
test('every role, weekday and window resolves from the same registry', () => {
  assert.match(check(),/11 roles · 63 actions · 32 skill sets · 308 weekly assignments/)
  let count = 0
  for (let day=5;day<12;day++) {
    for (const window of ['dawn','midday','dusk','night']) {
      const c = shiftClock({window,at:`2026-01-${String(day).padStart(2,'0')}T09:00Z`})
      for (const id of Object.keys(roles)) {
        const p = assignment(id,c)
        assert.equal(p.skipped,false)
        assert.equal(p.window,window)
        assert.ok(p.slots.length)
        for (const s of p.slots) {
          assert.ok(s.action_id.startsWith(`action.${id}.`))
          assert.ok(s.skills.length)
        }
        count++
      }
    }
  }
  assert.equal(count,308)
})

test('both densities have exactly four rest hours and complete shift coverage', () => {
  for (const dense of [false,true]) {
    const c = shiftClock({at,dense})
    const windows = getActiveWindows(c.window_contract)
    const counts = {}
    for (let minute=0;minute<1440;minute++) {
      const matches = windows.filter(w=>resolveWindowForMinute(minute,[w]))
      const rest = minute>=120 && minute<360
      assert.equal(matches.length,rest ? 0 : 1,`minute ${minute}`)
      if (!rest) counts[matches[0].id]=(counts[matches[0].id]??0)+1
    }
    assert.equal(Object.keys(counts).length,dense ? 16 : 4)
    assert.ok(Object.values(counts).every(n=>n===(dense ? 75 : 300)))
  }
})

test('the night retains its opening day across midnight and time zones', () => {
  for (const dense of [false,true]) {
    for (const time of ['00:20','01:40']) {
      const c = shiftClock({at:`2026-01-06T${time}Z`, dense})
      assert.equal(c.date,'2026-01-05')
      assert.equal(c.clock.day,'monday')
    }
    assert.equal(shiftClock({at:'2026-01-06T02:00Z',dense}).clock.window,null)
  }
  assert.equal(shiftClock({at:'2026-01-06T00:00Z',zone:'America/New_York'}).clock.window,'dusk')
  assert.throws(()=>shiftClock({at:'2026-01-06T10:00'}), /ISO/)
  assert.throws(()=>shiftClock({at,window:'later'}), /window/)
})

test('special shifts preserve standby, pulse restrictions, handoff limits and silent audit', () => {
  const c = shiftClock({at})
  assert.deepEqual(assignment('gauge',c).slots.map(s=>s.slot_id),['support_a'])
  assert.match(instructions(assignment('gauge',c,'system_audit')),/system_audit/)
  assert.throws(()=>assignment('gauge',c,'character_brief'),/Unknown action/)
  assert.equal(assignment('kestrel',c).comms_policy,'silent')
  assert.match(instructions(assignment('meridian',c)),/only after a concrete focus result, local only/)
  const dense = shiftClock({at,dense:true,window:'dawn_1'})
  const p = assignment('briar',dense)
  assert.equal(p.comms_policy,'light')
  assert.ok(!p.slots.some(s=>s.slot_id==='focus_a'))
  assert.equal(assignment('baton',dense).slots.find(s=>s.slot_id==='support_a').limit,3)
})

test('boot validation rejects foreign assignments and missing capabilities', () => {
  const bad = structuredClone(contracts)
  bad.weekly_matrix.agents.reed.monday.dusk.slots.focus_a.action_id = 'action.spindle.side_quest'
  delete bad.loadout_registry.loadouts['loadout.briar.character_brief']
  const {errors} = validateBootContracts(bad)
  assert.ok(errors.some(line=>line.includes('does not belong')))
  assert.ok(errors.some(line=>line.includes('Missing loadout')))
})

test('empty focus uses its fallback and completed slots stay closed', () => {
  const copy = structuredClone(contracts)
  copy.weekly_matrix.agents.briar.monday.dawn.slots.focus_a.action_id = null
  const result = resolveAgentWindow({...copy, agent_id:'briar',policy:{missing_coverage:'fail_hard'},
    runtime_state:{window_state:{slots:{focus_b:{status:'done'}}}},clock_context:shiftClock({at}).clock})
  assert.equal(result.slots[0].action_id,'action.briar.canon_weave')
  assert.equal(result.slots[1].should_execute,false)
})
