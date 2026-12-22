import { useRef } from 'react'
import Icon from './Icon.jsx'
import useSmoothWheel from './useSmoothWheel.js'
import { CONTACT_FIELDS, PHOTO_SIZE, contactHref, contactLabel } from '../world/layout.js'

// Full-screen view of the photo, so poster text is readable on any screen. Native dialog: Esc, focus trap, top layer.
const VIEWER_EXIT_MS = 220 // matches .viewer.is-closing in styles.css

function Photo({ src, title }) {
  const ref = useRef()
  const close = () => {
    const d = ref.current
    if (!d.open || d.classList.contains('is-closing')) return
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return d.close()
    d.classList.add('is-closing')
    setTimeout(() => { d.classList.remove('is-closing'); d.close() }, VIEWER_EXIT_MS)
  }
  return (
    <>
      <button className="popup-zoom" onClick={() => ref.current.showModal()} aria-label={`Perbesar foto ${title}`}>
        <img className="popup-media" src={src} alt={title} />
        <span className="popup-zoom-hint">Ketuk untuk perbesar</span>
      </button>
      {/* Esc stays here: it closes the photo, not the popup behind it. */}
      <dialog ref={ref} className="viewer" aria-label={title} onClick={close} onCancel={(e) => { e.preventDefault(); close() }} onKeyDown={(e) => e.key === 'Escape' && e.stopPropagation()}>
        <img src={src} alt={title} />
        <button className="icon-btn viewer-close" aria-label="Tutup foto"><Icon name="close" /></button>
      </dialog>
    </>
  )
}

function Frame({ title, label, color, leaving, onClose, head = true, children }) {
  const ref = useRef()
  useSmoothWheel(ref)
  return (
    <aside ref={ref} className={`popup${head ? '' : ' is-photo'}${leaving ? ' is-leaving' : ''}`} style={{ '--project': color }} aria-live="polite" aria-label={title}>
      {head && (
        <header className="popup-head">
          <span className="popup-label">{label}</span>
          <button className="icon-btn" onClick={onClose} aria-label="Tutup detail"><Icon name="close" /></button>
        </header>
      )}
      {children}
    </aside>
  )
}

function Contact({ project, leaving, onClose }) {
  const rows = CONTACT_FIELDS.filter(([k]) => project.links[k])
  return (
    <Frame title="Kontak" color="var(--sodium)" leaving={leaving} onClose={onClose}>
      <h2 className="popup-title">Mari terhubung</h2>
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
  // Photo only: the billboard poster already carries the project's name and story.
  const { title, image, color, links } = project
  return (
    <Frame title={title} color={color} leaving={leaving} onClose={onClose} head={false}>
      {/* Close sits on the photo so the panel needs no empty header row. */}
      <div className="popup-figure">
        {image ? (
          <Photo src={image} title={title} />
        ) : (
          <div className="popup-media popup-placeholder" aria-hidden="true">
            <span className="num">{PHOTO_SIZE[0]} × {PHOTO_SIZE[1]}</span>
          </div>
        )}
        <button className="icon-btn popup-close" onClick={onClose} aria-label="Tutup detail"><Icon name="close" /></button>
      </div>
      {(links.demo || links.repo) && (
        <p className="popup-links">
          {links.demo && <a href={links.demo} target="_blank" rel="noreferrer">Lihat demo <Icon name="external" /></a>}
          {links.repo && <a href={links.repo} target="_blank" rel="noreferrer">Lihat kode <Icon name="external" /></a>}
        </p>
      )}
    </Frame>
  )
}
