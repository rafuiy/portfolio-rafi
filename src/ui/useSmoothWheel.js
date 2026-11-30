import { useEffect } from 'react'

const EASE = 12 // higher = snappier; the remaining distance decays by e^(-EASE * seconds)

// Mouse-wheel scrolling on a scroll container eases toward its target instead of jumping per notch.
// Touch, scrollbar drag and keyboard scrolling stay native. Returns a detach function.
export function attachSmoothWheel(el, frame = requestAnimationFrame, cancel = cancelAnimationFrame, now = () => performance.now()) {
  let target = 0
  let pos = 0
  let raf = 0
  let last = 0

  const step = (t) => {
    const dt = Math.min((t - last) / 1000, 0.05)
    last = t
    pos += (target - pos) * (1 - Math.exp(-EASE * dt))
    if (Math.abs(target - pos) < 0.5) pos = target
    el.scrollTop = pos
    raf = pos === target ? 0 : frame(step)
  }

  const onWheel = (e) => {
    const max = el.scrollHeight - el.clientHeight
    if (e.ctrlKey || max <= 0) return // pinch-zoom, or nothing to scroll
    e.preventDefault()
    if (!raf) target = pos = el.scrollTop // resync after any native scroll
    const unit = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? el.clientHeight : 1
    target = Math.max(0, Math.min(max, target + e.deltaY * unit))
    if (!raf) {
      last = now()
      raf = frame(step)
    }
  }

  el.addEventListener('wheel', onWheel, { passive: false })
  return () => {
    el.removeEventListener('wheel', onWheel)
    cancel(raf)
  }
}

export default function useSmoothWheel(ref) {
  useEffect(() => {
    if (!ref.current || matchMedia('(prefers-reduced-motion: reduce)').matches) return
    return attachSmoothWheel(ref.current)
  }, [ref])
}
