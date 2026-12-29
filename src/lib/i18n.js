// Hindi/English switch. The English text is the key: t('Log in') returns the
// Hindi from hi.js when Hindi is on. {} in a key stands for any value, so
// t(`Day ${n}`) matches 'Day {}'. Messages from the database use the same keys.
import { SYLLABUS } from '../data/syllabus.js'
import { SYLLABUS_HI } from '../data/syllabus.hi.js'
import { HI } from './hi.js'
import { formatDate } from './training.js'

const KEY = 'dse-lang'
let lang = 'en'
try { if (localStorage.getItem(KEY) === 'hi') lang = 'hi' } catch { /* storage blocked: start in English */ }

export const getLang = () => lang
export function setLang(next) {
  lang = next
  document.documentElement.lang = next
  document.title = `${t('DSE Field Tracker')} | VTC Tradewings`
  try { localStorage.setItem(KEY, next) } catch { /* the choice lasts until reload */ }
}

// Longest first, so 'Day {} OJT Checklist' is tried before 'Day {}'.
const patterns = Object.entries(HI).filter(([en]) => en.includes('{}')).sort(([a], [b]) => b.length - a.length).map(([en, hi]) => [
  new RegExp(`^${en.split('{}').map((s) => s.replace(/[.*+?^$()|[\]\\]/g, '\\$&')).join('(.+)')}$`), hi,
])

export function toHindi(text) {
  if (HI[text]) return HI[text]
  for (const [pattern, hi] of patterns) {
    const found = text.match(pattern)
    // {1}, {2}... in the Hindi are the English values in order.
    if (found) return hi.replace(/\{(\d)\}/g, (_, n) => found[n])
  }
  return null
}

export const t = (text) => (lang === 'hi' && text && toHindi(text)) || text
export const syllabus = () => (lang === 'hi' ? SYLLABUS_HI : SYLLABUS)

const locale = () => (lang === 'hi' ? 'hi-IN' : 'en-GB')
export const date = (iso) => formatDate(iso, locale())
export const shortDate = (iso) => new Date(`${iso}T00:00:00Z`).toLocaleDateString(locale(), { day: '2-digit', month: 'short', timeZone: 'UTC' })
export const savedAt = (ts) => new Date(ts).toLocaleString(locale(), { timeZone: 'Asia/Kolkata', day: '2-digit', month: 'short', hour: 'numeric', minute: '2-digit', hour12: true })
