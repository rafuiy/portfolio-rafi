import { useLayoutEffect, useRef, useState } from 'react'
import Icon from './Icon.jsx'
import useSmoothWheel from './useSmoothWheel.js'
import { CONTACT_FIELDS, PHOTO_SIZE, contactHref, contactLabel } from '../world/layout.js'

// Clamped to a few lines on small screens (CSS); the toggle only appears when the text is actually cut off.
function Description({ text }) {
  const ref = useRef()
  const [open, setOpen] = useState(false)
  const [clamped, setClamped] = useState(false)
  useLayoutEffect(() => {
    const el = ref.current
    const check = () => setClamped(el.scrollHeight > el.clientHeight + 1)
    check()
    const ro = new ResizeObserver(check)
    ro.observe(el)
    return () => ro.disconnect()
  }, [text])
  return (
    <>
      <p ref={ref} id="popup-desc" className={`popup-desc${open ? ' is-open' : ''}`}>{text}</p>
      {(clamped || open) && (
        <button className="text-btn" aria-expanded={open} aria-controls="popup-desc" onClick={() => setOpen((o) => !o)}>
          {open ? 'Ringkas' : 'Baca selengkapnya'}
        </button>
      )}
    </>
  )
}

function Frame({ title, label, color, leaving, onClose, children }) {
  const ref = useRef()
  useSmoothWheel(ref)
  return (
    <aside ref={ref} className={`popup${leaving ? ' is-leaving' : ''}`} style={{ '--project': color }} aria-live="polite" aria-label={title}>
      <header className="popup-head">
        <span className="popup-label">{label}</span>
        <button className="icon-btn" onClick={onClose} aria-label="Tutup detail"><Icon name="close" /></button>
      </header>
      {children}
    </aside>
  )
}

function Contact({ project, leaving, onClose }) {
  const rows = CONTACT_FIELDS.filter(([k]) => project.links[k])
  return (
    <Frame title="Kontak" color="var(--sodium)" leaving={leaving} onClose={onClose}>
      <h2 className="popup-title">Mari ngobrol</h2>
      <ul className="contact-list">
        {rows.map(([k, name]) => (
          <li key={k}>
            <span className="contact-key">{name}</span>
            <a href={contactHref(k, project.links[k])} target={k === 'email' ? undefined : '_blank'} rel="noreferrer">
              {contactLabel(project.links[k])} <Icon name="external" />
            </a>
          </li>
        ))}
      </ul>
    </Frame>
  )
}

export default function Popup({ project, leaving, onClose }) {
  if (project.kind === 'contact') return <Contact project={project} leaving={leaving} onClose={onClose} />
  const { title, role, description, tech, image, color, links } = project
  return (
    <Frame title={title} label={role} color={color} leaving={leaving} onClose={onClose}>
      {image ? (
        <img className="popup-media" src={image} alt="" />
      ) : (
        <div className="popup-media popup-placeholder" aria-hidden="true">
          <span className="num">{PHOTO_SIZE[0]} × {PHOTO_SIZE[1]}</span>
        </div>
      )}
      <h2 className="popup-title">{title}</h2>
      <Description text={description} />
      <p className="popup-tech">{tech.join(' / ')}</p>
      {(links.demo || links.repo) && (
        <p className="popup-links">
          {links.demo && <a href={links.demo} target="_blank" rel="noreferrer">Lihat demo <Icon name="external" /></a>}
          {links.repo && <a href={links.repo} target="_blank" rel="noreferrer">Lihat kode <Icon name="external" /></a>}
        </p>
      )}
    </Frame>
  )
}
