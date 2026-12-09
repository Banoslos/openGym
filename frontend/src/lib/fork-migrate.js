// One-way upgrade for profiles written by the Banoslos fork (1.2.x/1.3.x), which grew its own
// shapes before it moved onto upstream openGym:
//
// - a set's kind letter `k`: 'w' warm-up, 'd' drop set, 'l'/'r' left/right side. Upstream keeps
//   a warm-up as `phase: 'warmup'` and a drop set as drops riding on the set before it
//   (workout-model.js), so 'w' becomes the phase, a 'd' row folds into the set it dropped from,
//   and 'l'/'r' become plain work sets (the numbers are kept, only the letter goes).
// - a routine slot's planned `layout` (one kind per set): its drop sets become the slot's
//   drop-set intensifier, on the last set only when that is where they were.
// - routine groups (`r.group` → `S.programs[].name`): the group's name becomes the routine's
//   folder, so the Plan still files them the same way. A temporary routine whose day has passed
//   goes, as it would have in the fork.
//
// Every step only touches what still carries a fork field, so running it twice changes nothing.

const DROP_PCT = 20

function migrateSets(sets) {
  if (!Array.isArray(sets) || !sets.some(s => s && s.k)) return sets
  const out = []
  for (const raw of sets) {
    const s = { ...raw }
    const k = s.k
    delete s.k
    if (k === 'w') { out.push({ ...s, phase: 'warmup' }); continue }
    if (k === 'd') {
      const host = [...out].reverse().find(x => x.phase !== 'warmup')
      if (host) {
        host.type = 'dropset'
        host.drops = [...(Array.isArray(host.drops) ? host.drops : []), { w: s.w || 0, r: s.r || 0, done: !!s.done }]
        continue
      }
    }
    out.push(s)
  }
  return out
}

function migrateEntry(e) {
  return e && Array.isArray(e.sets) && e.sets.some(s => s && s.k) ? { ...e, sets: migrateSets(e.sets) } : e
}

function migrateSlot(slot) {
  if (!slot || !Array.isArray(slot.layout)) return slot
  const { layout, ...rest } = slot
  const drops = layout.filter(k => k === 'd').length
  if (drops && !rest.intensifier) {
    const lastWork = layout.reduce((at, k, i) => (k === 'd' || k === 'w' ? at : i), -1)
    const onlyLast = layout.every((k, i) => k !== 'd' || i > lastWork)
    rest.intensifier = { type: 'dropset', count: onlyLast ? drops : 1, pct: DROP_PCT, ...(onlyLast ? { on: 'last' } : {}) }
  }
  return rest
}

export function migrateFork(S, today = new Date().toISOString().slice(0, 10)) {
  if (!S || typeof S !== 'object') return S
  const out = { ...S }
  if (Array.isArray(out.workouts) && out.workouts.some(w => (w.entries || []).some(e => (e.sets || []).some(s => s && s.k)))) {
    out.workouts = out.workouts.map(w => ({ ...w, entries: (w.entries || []).map(migrateEntry) }))
  }
  if (out.active && Array.isArray(out.active.entries)) {
    out.active = { ...out.active, entries: out.active.entries.map(migrateEntry) }
  }
  if (Array.isArray(out.routines)) {
    const groups = Array.isArray(out.programs) ? out.programs : []
    const nameOf = id => (groups.find(p => p && p.id === id) || {}).name
    out.routines = out.routines
      .filter(r => !(r && typeof r.temp === 'string' && r.temp < today))
      .map(r => {
        if (!r || !(r.group || r.temp || (r.ex || []).some(x => x && Array.isArray(x.layout)))) return r
        const { group, temp, ...rest } = r
        if (!rest.folder && group && nameOf(group)) rest.folder = nameOf(group)
        rest.ex = (rest.ex || []).map(migrateSlot)
        return rest
      })
  }
  return out
}
