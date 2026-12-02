import { useRef, useState } from 'react'
import { vibrate } from './sound.js'

// Hold an item to pick it up, then drag it among its siblings to move it. Holding without
// moving calls onHold instead (a set's menu). A short tap is left alone, so the buttons and
// fields inside the item keep working, and a finger that moves before the hold scrolls the page.
// The siblings are measured on pickup and slide into their new places while you drag; works
// for a column of rows and for a wrapping row of chips alike (nearest centre wins).
export function useHoldDrag({ onMove, onHold, delay = 400 }) {
  const els = useRef([])
  const [drag, setDrag] = useState(null)   // { from, over, dx, dy, rects, moved }

  const start = (i, ev) => {
    if (ev.button > 0 || ev.target.closest('input,textarea,.pop-card,.pop-backdrop')) return
    const x0 = ev.clientX, y0 = ev.clientY
    let held = false, moved = false, over = i, rects = null
    const block = e => { if (held) e.preventDefault() }
    const end = () => {
      clearTimeout(timer)
      window.removeEventListener('pointermove', mv)
      window.removeEventListener('pointerup', up)
      window.removeEventListener('pointercancel', up)
      window.removeEventListener('touchmove', block)
      window.removeEventListener('contextmenu', block)
    }
    const timer = setTimeout(() => {
      held = true
      rects = els.current.map(el => el && el.getBoundingClientRect())
      vibrate(15)
      setDrag({ from: i, over: i, dx: 0, dy: 0, rects, moved: false })
    }, delay)
    const mv = e => {
      const dx = e.clientX - x0, dy = e.clientY - y0
      if (!held) { if (Math.hypot(dx, dy) > 8) end(); return }
      if (!moved && Math.hypot(dx, dy) > 6) moved = true
      if (!moved) return
      const r0 = rects[i]
      const cx = r0.left + r0.width / 2 + dx, cy = r0.top + r0.height / 2 + dy
      let bd = Infinity
      rects.forEach((r, j) => {
        if (!r) return
        const d = Math.hypot(r.left + r.width / 2 - cx, r.top + r.height / 2 - cy)
        if (d < bd) { bd = d; over = j }
      })
      setDrag(d => d && { ...d, over, dx, dy, moved })
    }
    const up = e => {
      end()
      if (!held) return
      // The release would land as a click on whatever is under the finger (a stepper, the
      // check box): swallow that one click.
      const stop = ce => { ce.stopPropagation(); ce.preventDefault() }
      window.addEventListener('click', stop, { capture: true, once: true })
      setTimeout(() => window.removeEventListener('click', stop, true), 80)
      setDrag(null)
      if (e.type === 'pointercancel') return
      if (moved) { if (over !== i) onMove(i, over) } else if (onHold) onHold(i)
    }
    window.addEventListener('pointermove', mv)
    window.addEventListener('pointerup', up)
    window.addEventListener('pointercancel', up)
    window.addEventListener('touchmove', block, { passive: false })
    window.addEventListener('contextmenu', block)
  }

  // Where item i sits while something is being dragged: the dragged one follows the finger,
  // the ones it passed shift one place towards where it came from.
  const style = i => {
    if (!drag) return undefined
    const { from, over, dx, dy, rects, moved } = drag
    if (i === from) return { transform: moved ? `translate(${dx}px,${dy}px)` : 'scale(1.02)', zIndex: 5, position: 'relative', background: 'var(--surface-2)', borderRadius: 10, boxShadow: '0 6px 18px rgba(0,0,0,.25)' }
    const to = from < over && i > from && i <= over ? i - 1 : over < from && i >= over && i < from ? i + 1 : i
    if (to === i || !rects[i] || !rects[to]) return { transition: 'transform .15s' }
    return { transform: `translate(${rects[to].left - rects[i].left}px,${rects[to].top - rects[i].top}px)`, transition: 'transform .15s' }
  }

  const bind = i => ({
    ref: el => { els.current[i] = el },
    onPointerDown: ev => start(i, ev),
    onContextMenu: e => e.preventDefault(),
  })
  return { bind, style, dragging: !!drag }
}

// Move one item of an array to another index, in place.
export function moveItem(arr, from, to) {
  const [x] = arr.splice(from, 1)
  arr.splice(to, 0, x)
  return arr
}
