import Icon from './Icon.jsx'
import { CONTACT_FIELDS, contactHref, contactLabel } from '../world/layout.js'

const pad = (n) => String(n).padStart(2, '0')

function Frame({ label, title, color, onClose, children }) {
  return (
    <aside className="popup" style={{ '--project': color }} aria-live="polite" aria-label={title}>
      <header className="popup-head">
        <span className={/\d/.test(label) ? 'num' : undefined}><span className="popup-swatch" />{label}</span>
        <button className="icon-btn" onClick={onClose} aria-label="Tutup detail"><Icon name="close" /></button>
      </header>
      {children}
    </aside>
  )
}

function Contact({ project, onClose }) {
  const rows = CONTACT_FIELDS.filter(([k]) => project.links[k])
  return (
    <Frame label="Kontak" title="Kontak" color="var(--sodium)" onClose={onClose}>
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

export default function Popup({ project, index, total, onClose }) {
  if (project.kind === 'contact') return <Contact project={project} onClose={onClose} />
  const { title, year, role, description, tech, image, color, links } = project
  return (
    <Frame label={`${pad(index + 1)} / ${pad(total)}`} title={title} color={color} onClose={onClose}>
      {image ? (
        <img className="popup-media" src={image} alt="" />
      ) : (
        <div className="popup-media popup-placeholder" aria-hidden="true">{pad(index + 1)}</div>
      )}
      <h2 className="popup-title">{title}</h2>
      <p className="popup-meta"><span className="num">{year}</span> · {role}</p>
      <p className="popup-desc">{description}</p>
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
