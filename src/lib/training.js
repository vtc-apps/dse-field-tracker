// Pure training rules shared by the UI, the demo store and the tests.
export const TOTAL_DAYS = 12

export const CATEGORIES = [
  { key: 'product', label: 'Product & Detailer', hint: 'Brands, margins, SKUs, detailer use' },
  { key: 'bcp', label: 'BCP Call Execution', hint: 'All call steps, in order' },
  { key: 'pfd_pda', label: 'PFD, PDA & Geo-tag', hint: 'VDMI plan, orders in store, CCR' },
  { key: 'selling', label: 'Selling & Collection', hint: 'IP/DP, SBD, objections, deposit' },
]

export const today = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(new Date())

export function addDays(iso, n) {
  const d = new Date(`${iso}T00:00:00Z`)
  d.setUTCDate(d.getUTCDate() + n)
  return d.toISOString().slice(0, 10)
}

export const formatDate = (iso, locale = 'en-GB') => iso
  ? new Date(`${iso}T00:00:00Z`).toLocaleDateString(locale, { day: '2-digit', month: 'short', year: 'numeric', timeZone: 'UTC' })
  : '–'

const later = (a, b) => (a > b ? a : b)

export const isSunday = (iso) => new Date(`${iso}T00:00:00Z`).getUTCDay() === 0

// The nth training date counting from `iso`, which is the 1st unless it is a
// skipped Sunday. dse.skip_sundays comes from the database, the only switch.
function nthTrainingDate(iso, n, skipSundays) {
  let date = iso
  for (;;) {
    if (!(skipSundays && isSunday(date)) && --n <= 0) return date
    date = addDays(date, 1)
  }
}

// The next date that can still be logged: today, or the next training date once
// today is logged.
export function nextOpenDate(dse, now = today()) {
  const open = dse.last_log_date && dse.last_log_date >= now ? addDays(dse.last_log_date, 1) : now
  return nthTrainingDate(later(open, dse.training_start_date), 1, dse.skip_sundays)
}

// The 12th training date, + 1 training date per absent day. Dates left unlogged also push it out, so
// the projection is never earlier than the pending days can actually finish.
export function projectedCompletion(dse, now = today()) {
  if (dse.status === 'completed') return dse.last_present_date
  return later(
    nthTrainingDate(dse.training_start_date, TOTAL_DAYS + dse.absent_count, dse.skip_sundays),
    nthTrainingDate(nextOpenDate(dse, now), TOTAL_DAYS - dse.days_done, dse.skip_sundays),
  )
}

export const avgScore = (dses) => {
  const days = dses.reduce((n, d) => n + d.days_done, 0)
  return days ? Math.round(dses.reduce((n, d) => n + d.total_score, 0) / days) : null
}

export function attentionFlags(dse) {
  const flags = []
  if (dse.absent_count >= 2) flags.push(`${dse.absent_count} STL absent days`)
  const avg = avgScore([dse])
  if (avg !== null && dse.total_score < dse.days_done * 50) flags.push(`Low score, avg ${avg}%`)
  return flags
}

export function summariseStls(stls, dses) {
  return stls.map((stl) => {
    const own = dses.filter((d) => d.stl_id === stl.id)
    return {
      ...stl,
      assigned: own.length,
      active: own.filter((d) => d.status === 'active').length,
      completed: own.filter((d) => d.status === 'completed').length,
      absent: own.reduce((n, d) => n + d.absent_count, 0),
      avg: avgScore(own),
    }
  })
}

// Quotes for CSV, and stops Excel from running a typed value as a formula.
const cell = (v) => {
  let s = v == null ? '' : String(v)
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`
  return /[",\r\n]/.test(s) ? `"${s.replaceAll('"', '""')}"` : s
}

export function buildCsv(stls, dses) {
  const stlById = Object.fromEntries(stls.map((s) => [s.id, s]))
  const rows = [
    [`DSE 12-Day OJT Report, ${formatDate(today())}`], [],
    ['DSE TRACKING'],
    ['DSE Code', 'DSE Name', 'Mobile', 'Section', 'Branch', 'STL', 'Date of Joining', 'Training Start', 'Days Done (of 12)',
      'STL Absent Days', 'Projected / Actual Completion', 'Status', 'Total Score (of 1200)', 'Avg Score %', 'Attention'],
    ...dses.map((d) => [d.emp_code, d.name, d.mobile, d.section, stlById[d.stl_id]?.branch, stlById[d.stl_id]?.name,
      d.date_of_joining, d.training_start_date, d.days_done, d.absent_count, projectedCompletion(d), d.status,
      d.total_score, avgScore([d]), attentionFlags(d).join('; ')]),
    [], ['STL SUMMARY'],
    ['STL', 'Branch', 'Designation', 'Assigned DSEs', 'Active', 'Completed', 'STL Absent Days', 'Avg Score %'],
    ...summariseStls(stls, dses).map((s) => [s.name, s.branch, s.designation, s.assigned, s.active, s.completed, s.absent, s.avg]),
  ]
  return '\uFEFF' + rows.map((r) => r.map(cell).join(',')).join('\r\n')
}
