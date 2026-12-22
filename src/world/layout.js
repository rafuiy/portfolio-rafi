import content from '../data/content.json'
import { billboardSlots } from './track.js'

// Project photo size: popup and billboard both show it at 2:1, so an image this size needs no cropping setup.
export const PHOTO_SIZE = [1600, 800]

export const CONTACT_FIELDS = [['email', 'Email'], ['linkedin', 'LinkedIn'], ['github', 'GitHub'], ['instagram', 'Instagram']]
export const contactHref = (key, value) => (key === 'email' ? `mailto:${value}` : value)
export const contactLabel = (value) => value.replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, '')

// The contact billboard closes the loop: after the last project, before project 1.
const contact = { id: 'contact', kind: 'contact', title: 'Kontak', color: '#ffb54a', billboard: '/projects/contact.webp', links: content.owner.links }
export const entries = [...content.projects, contact]

// One billboard per entry, spread evenly around the loop.
export const slots = billboardSlots(entries.length).map((s, k) => ({ ...s, project: entries[k], index: k }))

export const nearBillboard = (x, z, r) => slots.some((s) => Math.hypot(s.pos.x - x, s.pos.z - z) < r)
