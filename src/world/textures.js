import * as THREE from 'three'

export function mulberry32(seed) {
  return () => {
    seed |= 0
    seed = (seed + 0x6d2b79f5) | 0
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function canvasTexture(w, h, draw, repeat = false) {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  draw(c.getContext('2d'), w, h)
  const tex = new THREE.CanvasTexture(c)
  tex.colorSpace = THREE.SRGBColorSpace
  if (repeat) tex.wrapS = tex.wrapT = THREE.RepeatWrapping
  return tex
}

const WINDOW_COLORS = ['#ffcf8a', '#ffd9a0', '#f6b968', '#ffe2b8', '#cfdcff']

export function windowTexture(cols, rows, lit, seed) {
  const rng = mulberry32(seed)
  return canvasTexture(cols * 16, rows * 16, (g, w, h) => {
    g.fillStyle = '#000'
    g.fillRect(0, 0, w, h)
    for (let y = 0; y < rows; y++) {
      for (let x = 0; x < cols; x++) {
        if (rng() > lit) continue
        g.globalAlpha = 0.35 + rng() * 0.65
        g.fillStyle = WINDOW_COLORS[Math.floor(rng() * WINDOW_COLORS.length)]
        g.fillRect(x * 16 + 4, y * 16 + 3, 8, 10)
      }
    }
  }, true)
}

export const roadTexture = () => {
  const tex = canvasTexture(128, 512, (g) => {
    g.fillStyle = '#2b2e36'
    g.fillRect(0, 0, 128, 512)
    g.fillStyle = '#c9c4b8'
    g.fillRect(6, 0, 3, 512)
    g.fillRect(119, 0, 3, 512)
    g.fillStyle = '#e0a84e'
    g.fillRect(62, 0, 4, 220)
  }, true)
  tex.anisotropy = 8
  return tex
}

export const glowTexture = () =>
  canvasTexture(128, 128, (g) => {
    const r = g.createRadialGradient(64, 64, 0, 64, 64, 64)
    r.addColorStop(0, 'rgba(255,255,255,1)')
    r.addColorStop(1, 'rgba(255,255,255,0)')
    g.fillStyle = r
    g.fillRect(0, 0, 128, 128)
  })

export function signTexture(kind) {
  return canvasTexture(256, 256, (g) => {
    if (kind === 'speed') {
      g.fillStyle = '#e9e4d8'
      g.beginPath(); g.arc(128, 128, 120, 0, Math.PI * 2); g.fill()
      g.strokeStyle = '#a3322a'; g.lineWidth = 26
      g.beginPath(); g.arc(128, 128, 104, 0, Math.PI * 2); g.stroke()
      g.fillStyle = '#16181e'; g.font = '800 110px Archivo, sans-serif'
      g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('30', 128, 136)
    } else if (kind === 'chevron') {
      g.fillStyle = '#d9a440'; g.fillRect(0, 40, 256, 176)
      g.fillStyle = '#16181e'
      for (const x of [40, 120]) {
        g.beginPath(); g.moveTo(x, 70); g.lineTo(x + 70, 128); g.lineTo(x, 186)
        g.lineTo(x + 30, 186); g.lineTo(x + 100, 128); g.lineTo(x + 30, 70); g.fill()
      }
    } else {
      g.fillStyle = '#2f5d8a'; g.fillRect(16, 16, 224, 224)
      g.fillStyle = '#e9e4d8'; g.font = '800 170px Archivo, sans-serif'
      g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('P', 128, 138)
    }
  })
}

const luminance = (hex) => {
  const n = parseInt(hex.slice(1), 16)
  return (0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255
}

// Billboard face: placeholder poster from project data, replaced by the photo once `image` loads.
export function billboardTexture(project, index) {
  const c = document.createElement('canvas')
  c.width = 1024
  c.height = 512
  const g = c.getContext('2d')
  const tex = new THREE.CanvasTexture(c)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = 8
  let hasPhoto = false

  const drawPoster = () => {
    if (hasPhoto) return
    const bg = project.color || '#c9c2b0'
    const fg = luminance(bg) > 0.5 ? '#0a0d14' : '#ece6d8'
    g.fillStyle = bg
    g.fillRect(0, 0, 1024, 512)
    g.fillStyle = fg
    g.textBaseline = 'alphabetic'
    g.font = '800 290px Archivo, sans-serif'
    g.fillText(String(index + 1).padStart(2, '0'), 44, 290)
    g.font = "500 24px 'IBM Plex Mono', monospace"
    g.fillText(`${project.year}  /  ${project.tech.slice(0, 3).join('  /  ')}`.toUpperCase(), 52, 372)
    let size = 72
    do { g.font = `700 ${size}px Archivo, sans-serif`; size -= 4 } while (g.measureText(project.title).width > 930 && size > 30)
    g.fillText(project.title, 48, 460)
    tex.needsUpdate = true
  }

  drawPoster()
  document.fonts?.load('800 290px Archivo').then(drawPoster, () => {})

  if (project.image) {
    const img = new Image()
    img.onload = () => {
      hasPhoto = true
      const s = Math.max(1024 / img.width, 512 / img.height)
      const w = img.width * s
      const h = img.height * s
      g.drawImage(img, (1024 - w) / 2, (512 - h) / 2, w, h)
      tex.needsUpdate = true
    }
    img.src = project.image
  }
  return tex
}

// Contact billboard: name, then one line per filled link.
export function contactTexture(owner, fields, label) {
  const c = document.createElement('canvas')
  c.width = 1024
  c.height = 512
  const g = c.getContext('2d')
  const tex = new THREE.CanvasTexture(c)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = 8
  const draw = () => {
    g.fillStyle = '#ffb54a'
    g.fillRect(0, 0, 1024, 512)
    g.fillStyle = '#0a0d14'
    g.font = '800 120px Archivo, sans-serif'
    g.fillText('Kontak', 48, 140)
    g.font = '600 34px Archivo, sans-serif'
    g.fillStyle = '#3a2a12'
    g.fillText(owner.name, 52, 196)
    const rows = fields.filter(([k]) => owner.links[k])
    rows.forEach(([k, name], r) => {
      const y = 286 + r * 62
      g.fillStyle = '#3a2a12'
      g.font = "600 26px Archivo, sans-serif"
      g.fillText(name.toUpperCase(), 52, y)
      g.fillStyle = '#0a0d14'
      g.font = '700 38px Archivo, sans-serif'
      g.fillText(label(owner.links[k]), 270, y)
    })
    tex.needsUpdate = true
  }
  draw()
  document.fonts?.load('800 120px Archivo').then(draw, () => {})
  return tex
}

// Gas station price pylon: generic, no brand.
export const stationSignTexture = () =>
  canvasTexture(256, 176, (g) => {
    g.fillStyle = '#10131a'
    g.fillRect(0, 0, 256, 176)
    g.fillStyle = '#ffb54a'
    g.fillRect(0, 0, 256, 14)
    g.fillStyle = '#ece6d8'
    g.font = '800 78px Archivo, sans-serif'
    g.textAlign = 'center'
    g.fillText('BBM', 128, 100)
    g.font = '600 30px Archivo, sans-serif'
    g.fillStyle = '#a9adb6'
    g.fillText('24 JAM', 128, 150)
  })
