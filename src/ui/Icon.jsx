// Authored stroke icons: one family, 1.5px stroke, 24px grid.
const PATHS = {
  close: 'M6 6l12 12M18 6L6 18',
  external: 'M8 16L16 8M9 8h7v7',
  arrow: 'M5 12h13M13 7l5 5-5 5',
}

export default function Icon({ name }) {
  return (
    <svg className="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="square" aria-hidden="true">
      <path d={PATHS[name]} />
    </svg>
  )
}
