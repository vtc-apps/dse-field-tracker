// Local fallback, used only when the Supabase keys are missing. It holds made-up
// people in this browser's localStorage and follows the same rules as the
// database functions in supabase/migrations.
import { addDays, isSunday, today, TOTAL_DAYS } from './training.js'

const KEY = 'dse-demo'
const id = () => crypto.randomUUID()
const fail = (message) => { throw new Error(message) }

function seed() {
  const stls = [['Demo STL One', 'Noida'], ['Demo STL Two', 'Meerut'], ['Demo STL Three', 'Agra']]
    .map(([name, branch], i) => ({ id: id(), emp_code: `DEMO${i + 1}`, name, branch, designation: 'Sales Team Leader' }))
  const dse = (n, stl, start, extra) => ({
    id: id(), emp_code: `DSE00${n}`, name: `Sample DSE ${n}`, mobile: `900000000${n}`, section: 'Batch 1', stl_id: stl.id,
    date_of_joining: start, training_start_date: start, is_new: false, assigned_at: new Date().toISOString(),
    status: 'active', total_score: 0, completed_at: null, ...extra,
  })
  return { stls, logs: [], dses: [dse(1, stls[0], today(), { is_new: true }), dse(2, stls[0], addDays(today(), -4)), dse(3, stls[1], addDays(today(), -2))] }
}

const read = () => JSON.parse(localStorage.getItem(KEY)) ?? write(seed())
const write = (db) => { localStorage.setItem(KEY, JSON.stringify(db)); return db }

function logDate(db, dseId, date, logId) {
  const dse = db.dses.find((d) => d.id === dseId) ?? fail('This DSE is not assigned to you.')
  if (dse.status === 'completed' && !logId) fail('This DSE has already completed all 12 days.')
  if (date > today()) fail('You cannot log a future date.')
  if (date < dse.training_start_date) fail('That date is before the training start date.')
  if (isSunday(date)) fail('Sundays are not training days. Choose another date.')
  if (db.logs.some((l) => l.dse_id === dseId && l.log_date === date && l.id !== logId)) fail('That date is already logged and locked.')
  return dse
}

export const demoRpc = {
  login_directory() {
    const db = read()
    return db.stls.map((s) => ({ id: s.id, name: s.name, branch: s.branch, new_count: db.dses.filter((d) => d.stl_id === s.id && d.is_new).length }))
  },
  app_login({ p_username, p_stl_id, p_password }) {
    if (!p_stl_id) {
      return p_username?.trim().toLowerCase() === 'admin' && p_password === 'demo'
        ? { token: 'admin', role: 'admin', name: 'Admin' } : { error: 'Incorrect username or password.' }
    }
    const stl = read().stls.find((s) => s.id === p_stl_id)
    return stl?.emp_code === p_password.trim().toUpperCase()
      ? { token: stl.id, role: 'stl', name: stl.name, branch: stl.branch } : { error: 'Incorrect password. Use your STL employee code.' }
  },
  app_logout() {},
  get_dashboard({ p_token }) {
    const db = read()
    const mine = (stlId) => p_token === 'admin' || stlId === p_token
    return {
      stls: db.stls.filter((s) => mine(s.id)),
      dses: db.dses.filter((d) => mine(d.stl_id)).map((d) => {
        const logs = db.logs.filter((l) => l.dse_id === d.id)
        const present = logs.filter((l) => l.status === 'present')
        const last = (ls) => ls.map((l) => l.log_date).sort().at(-1) ?? null
        return { ...d, days_done: present.length, absent_count: logs.length - present.length, last_log_date: last(logs), last_present_date: last(present), skip_sundays: true }
      }),
    }
  },
  get_logs: ({ p_dse_id }) => read().logs.filter((l) => l.dse_id === p_dse_id).sort((a, b) => a.log_date.localeCompare(b.log_date)),
  assign_dse(p) {
    const db = read()
    const emp_code = p.p_emp_code.trim().toUpperCase()
    if (db.dses.some((d) => d.emp_code === emp_code)) fail(`Employee code ${emp_code} is already assigned.`)
    db.dses.unshift({
      id: id(), emp_code, name: p.p_name.trim(), mobile: p.p_mobile, section: p.p_section.trim(), stl_id: p.p_stl_id,
      date_of_joining: p.p_date_of_joining, training_start_date: p.p_training_start_date, is_new: true,
      assigned_at: new Date().toISOString(), status: 'active', total_score: 0, completed_at: null,
    })
    write(db)
  },
  update_dse(p) {
    const db = read()
    const emp_code = p.p_emp_code.trim().toUpperCase()
    if (db.dses.some((d) => d.emp_code === emp_code && d.id !== p.p_dse_id)) fail(`Employee code ${emp_code} is already assigned.`)
    if (db.logs.some((l) => l.dse_id === p.p_dse_id && l.log_date < p.p_training_start_date)) fail('Training cannot start after the first logged date.')
    const dse = db.dses.find((d) => d.id === p.p_dse_id)
    if (dse.stl_id !== p.p_stl_id) Object.assign(dse, { is_new: dse.status === 'active', assigned_at: new Date().toISOString() })
    Object.assign(dse, {
      emp_code, name: p.p_name.trim(), mobile: p.p_mobile, section: p.p_section.trim(), stl_id: p.p_stl_id,
      date_of_joining: p.p_date_of_joining, training_start_date: p.p_training_start_date,
    })
    write(db)
  },
  edit_day({ p_log_id, p_date, p_scores, p_checklist, p_remarks }) {
    const db = read()
    const log = db.logs.find((l) => l.id === p_log_id)
    const dse = logDate(db, log.dse_id, p_date, log.id)
    const days = db.logs.filter((l) => l.dse_id === dse.id && l.training_day)
    if (days.some((l) => (l.training_day < log.training_day && l.log_date >= p_date) || (l.training_day > log.training_day && l.log_date <= p_date))) {
      fail(`Day ${log.training_day} must stay between the days before and after it.`)
    }
    Object.assign(log, {
      log_date: p_date, score_total: Object.values(p_scores).reduce((a, b) => a + b, 0), score_breakdown: p_scores,
      checklist_status: p_checklist, remarks: p_remarks.trim() || null, edited_at: new Date().toISOString(),
    })
    dse.total_score = days.reduce((n, l) => n + l.score_total, 0)
    write(db)
  },
  remove_absence({ p_log_id }) {
    const db = read()
    db.logs = db.logs.filter((l) => l.id !== p_log_id)
    write(db)
  },
  mark_seen({ p_dse_id }) {
    const db = read()
    db.dses.find((d) => d.id === p_dse_id).is_new = false
    write(db)
  },
  mark_stl_absent({ p_dse_id, p_date }) {
    const db = read()
    logDate(db, p_dse_id, p_date)
    db.logs.push({ id: id(), dse_id: p_dse_id, log_date: p_date, training_day: null, status: 'stl_absent', score_total: 0, day_end_saved_at: new Date().toISOString() })
    write(db)
  },
  save_day({ p_dse_id, p_date, p_day, p_scores, p_checklist, p_remarks }) {
    const db = read()
    const dse = logDate(db, p_dse_id, p_date)
    const present = db.logs.filter((l) => l.dse_id === p_dse_id && l.status === 'present')
    if (p_day !== present.length + 1) fail(`Day ${present.length + 1} is the next pending day. Refresh and try again.`)
    if (present.some((l) => l.log_date >= p_date)) fail(`Day ${p_day} must be dated after Day ${p_day - 1}.`)
    const score_total = Object.values(p_scores).reduce((a, b) => a + b, 0)
    const now = new Date().toISOString()
    db.logs.push({ id: id(), dse_id: p_dse_id, log_date: p_date, training_day: p_day, status: 'present', score_total, score_breakdown: p_scores, checklist_status: p_checklist, remarks: p_remarks.trim() || null, day_end_saved_at: now })
    Object.assign(dse, { is_new: false, total_score: dse.total_score + score_total }, p_day === TOTAL_DAYS && { status: 'completed', completed_at: now })
    write(db)
  },
}
