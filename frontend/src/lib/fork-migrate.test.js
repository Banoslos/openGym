import { describe, it, expect } from 'vitest'
import { migrateFork } from './fork-migrate.js'

describe('migrateFork', () => {
  it('turns set kinds into warm-up phases and drops on the set before', () => {
    const S = { workouts: [{ d: '2026-10-01', entries: [{ id: 'x', sets: [
      { w: 30, r: 8, done: true, k: 'w' },
      { w: 60, r: 8, done: true },
      { w: 45, r: 8, done: true, k: 'd' },
      { w: 60, r: 8, done: true, k: 'l' },
    ] }] }] }
    expect(migrateFork(S).workouts[0].entries[0].sets).toEqual([
      { w: 30, r: 8, done: true, phase: 'warmup' },
      { w: 60, r: 8, done: true, type: 'dropset', drops: [{ w: 45, r: 8, done: true }] },
      { w: 60, r: 8, done: true },
    ])
  })

  it('turns a planned layout into a drop-set intensifier and a group into a folder', () => {
    const S = {
      programs: [{ id: 'g1', name: 'Settembre', week: {} }],
      routines: [
        { id: 'a', name: 'Push', group: 'g1', ex: [{ id: 'x', sets: 2, layout: ['w', '', '', 'd'] }] },
        { id: 'b', name: 'Old', temp: '2020-01-01', ex: [] },
      ],
    }
    const out = migrateFork(S, '2026-12-09')
    expect(out.routines).toEqual([
      { id: 'a', name: 'Push', folder: 'Settembre', ex: [{ id: 'x', sets: 2, intensifier: { type: 'dropset', count: 1, pct: 20, on: 'last' } }] },
    ])
  })

  it('leaves an upstream profile alone and is idempotent', () => {
    const S = { workouts: [{ entries: [{ id: 'x', sets: [{ w: 1, r: 1, phase: 'warmup' }] }] }], routines: [{ id: 'a', ex: [] }] }
    expect(migrateFork(S)).toEqual(S)
    const once = migrateFork({ routines: [{ id: 'a', group: 'g', ex: [{ id: 'x', layout: ['', 'd'] }] }], programs: [{ id: 'g', name: 'G' }] })
    expect(migrateFork(once)).toEqual(once)
  })
})
