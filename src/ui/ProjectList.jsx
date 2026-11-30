import { useRef } from 'react'
import Icon from './Icon.jsx'
import useSmoothWheel from './useSmoothWheel.js'

const pad = (n) => String(n).padStart(2, '0')

export default function ProjectList({ projects, contact, onPick, onClose }) {
  const ref = useRef()
  useSmoothWheel(ref)
  return (
    <div ref={ref} className="list" role="dialog" aria-modal="true" aria-label="Semua project">
      <header className="list-head">
        <h2>Semua project</h2>
        <button className="icon-btn" onClick={onClose} aria-label="Tutup daftar project" autoFocus><Icon name="close" /></button>
      </header>
      <ol className="list-rows">
        {projects.map((p, i) => (
          <li key={p.id}>
            <button className="list-row" onClick={() => onPick(p.id)} style={{ '--project': p.color }}>
              <span className="num list-index">{pad(i + 1)}</span>
              <span className="list-title">{p.title}</span>
              <span className="list-tech">{p.tech.join(' / ')}</span>
            </button>
          </li>
        ))}
        <li>
          <button className="list-row" onClick={() => onPick(contact.id)} style={{ '--project': 'var(--sodium)' }}>
            <span className="num list-index">{pad(projects.length + 1)}</span>
            <span className="list-title">Kontak</span>
            <span className="list-tech">Email / LinkedIn / GitHub / Instagram</span>
          </button>
        </li>
      </ol>
    </div>
  )
}
