import { useEffect, useRef, useState } from 'react'
import { input } from '../world/state.js'

const RADIUS = 46

export default function Joystick() {
  const knob = useRef()
  const origin = useRef(null)
  const [hint, setHint] = useState(true)

  useEffect(() => {
    // Hide the hint after the first real input, keyboard or touch.
    const id = setInterval(() => input.touched && (setHint(false), clearInterval(id)), 250)
    return () => clearInterval(id)
  }, [])

  const move = (e) => {
    if (!origin.current) return
    let dx = e.clientX - origin.current.x
    let dy = e.clientY - origin.current.y
    const len = Math.hypot(dx, dy)
    if (len > RADIUS) { dx *= RADIUS / len; dy *= RADIUS / len }
    knob.current.style.transform = `translate(${dx}px, ${dy}px)`
    input.joyX = dx / RADIUS
    input.joyY = -dy / RADIUS
  }
  const start = (e) => {
    const r = e.currentTarget.getBoundingClientRect()
    origin.current = { x: r.left + r.width / 2, y: r.top + r.height / 2 }
    e.currentTarget.setPointerCapture(e.pointerId)
    input.touched = true
    move(e)
  }
  const end = () => {
    origin.current = null
    knob.current.style.transform = ''
    input.joyX = input.joyY = 0
  }

  return (
    <div className="joystick-wrap">
      <div
        className="joystick"
        role="application"
        aria-label="Joystick: geser ke atas untuk maju, kiri dan kanan untuk belok"
        onPointerDown={start}
        onPointerMove={move}
        onPointerUp={end}
        onPointerCancel={end}
      >
        <div className="joystick-knob" ref={knob} />
      </div>
      {hint && (
        <p className="joystick-hint">
          Geser untuk menyetir<span className="kbd-only"> · atau WASD</span>
        </p>
      )}
    </div>
  )
}
