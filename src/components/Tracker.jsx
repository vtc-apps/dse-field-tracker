import { useCallback, useEffect, useRef, useState } from 'react'
import { ArrowLeft, CalendarX, Check, ChevronDown, Lock, Pencil, Phone, Save, Trash2, Trophy } from 'lucide-react'
import { SYLLABUS } from '../data/syllabus.js'
import { CATEGORIES, TOTAL_DAYS, formatDate, isSunday, nextOpenDate, projectedCompletion, today } from '../lib/training.js'
import DseModal from './DseModal.jsx'
import { BrandTable } from './SyllabusModal.jsx'
import { ErrorNote, Field, Loading, Modal, ProgressBar } from './ui.jsx'

const CHIPS = ['Good Pitch', 'Strong Closing', 'Needs Objection Handling', 'Punctual']
const savedAt = (ts) => new Date(ts).toLocaleString('en-GB', { timeZone: 'Asia/Kolkata', day: '2-digit', month: 'short', hour: 'numeric', minute: '2-digit', hour12: true })

export default function Tracker({ dse, stls, sections, isAdmin, call, refresh, onBack }) {
  const stl = stls.find((s) => s.id === dse.stl_id)
  const [logs, setLogs] = useState(null)
  const [error, setError] = useState('')
  const [selected, setSelected] = useState(null) // a saved log id, or null for the pending day
  const [editingDse, setEditingDse] = useState(false)

  const loadLogs = useCallback(async () => {
    try { setLogs(await call('get_logs', { p_dse_id: dse.id })); setError('') } catch (e) { setError(e.message) }
  }, [call, dse.id])
  // The counts change whenever a log is saved, here or on another device.
  useEffect(() => { loadLogs() }, [loadLogs, dse.days_done, dse.absent_count])

  const completed = dse.status === 'completed'
  const pendingDay = dse.days_done + 1
  const log = logs?.find((l) => l.id === selected)
  const reload = () => Promise.all([refresh(), loadLogs()])
  const afterSave = async () => { setSelected(null); await reload() }

  return (
    <>
      <div className="flex justify-between gap-2">
        <button className="btn-quiet" onClick={onBack}><ArrowLeft className="size-4" />All DSEs</button>
        {isAdmin && <button className="btn-quiet" onClick={() => setEditingDse(true)}><Pencil className="size-4" />Edit DSE</button>}
      </div>
      {editingDse && <DseModal dse={dse} stls={stls} sections={sections} call={call} onClose={() => setEditingDse(false)} onDone={async () => { await refresh(); setEditingDse(false) }} />}

      <section className="glass space-y-3 p-4 sm:p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-xl font-bold">{dse.name}</h2>
            <p className="text-sm text-muted">{dse.emp_code}, {dse.section}, STL {stl.name} ({stl.branch})</p>
            <a href={`tel:+91${dse.mobile}`} className="mt-1 inline-flex items-center gap-1.5 text-sm text-[#5eb1ff]"><Phone className="size-3.5" />{dse.mobile}</a>
          </div>
          <p className="text-right tabular-nums"><b className="text-3xl">{dse.total_score}</b><span className="text-muted">/1200</span></p>
        </div>
        <ProgressBar dse={dse} />
        <p className="flex flex-wrap gap-x-5 gap-y-1 text-sm text-slate-300">
          <span><b>{dse.days_done}/{TOTAL_DAYS}</b> days</span>
          <span className={dse.absent_count ? 'text-warn' : ''}><b>{dse.absent_count}</b> STL absent</span>
          <span>DOJ <b>{formatDate(dse.date_of_joining)}</b></span>
          <span>Training started <b>{formatDate(dse.training_start_date)}</b></span>
          <span>{completed ? 'Completed' : 'Projected completion'} <b>{formatDate(projectedCompletion(dse))}</b></span>
        </p>
      </section>

      <ErrorNote>{error}</ErrorNote>
      {!logs ? !error && <Loading /> : (
        <>
          <Timeline logs={logs} selected={selected} onSelect={setSelected} pendingDay={completed ? null : pendingDay} />
          {completed && !log && (
            <section className="glass border-good/40! p-6 text-center">
              <Trophy className="mx-auto size-10 text-good" />
              <h3 className="mt-2 text-xl font-bold">12-day training completed</h3>
              <p className="mt-1 text-slate-300">Final score {dse.total_score} of 1200 ({Math.round(dse.total_score / 12)}%). Tap any day above to see its record.</p>
            </section>
          )}
          {log ? <SavedDay key={log.id} log={log} logs={logs} isAdmin={isAdmin} call={call} onChanged={reload} onRemoved={afterSave} />
            : !completed && <PendingDay key={pendingDay} dse={dse} logs={logs} day={pendingDay} isAdmin={isAdmin} call={call} onSaved={afterSave} />}
        </>
      )}
    </>
  )
}

// Saved dates in order, then the pending day, then the days still to come.
function Timeline({ logs, selected, onSelect, pendingDay }) {
  const box = 'flex min-w-24 shrink-0 flex-col rounded-xl border px-3 py-2 text-left text-xs'
  const pendingRef = useRef(null)
  useEffect(() => { pendingRef.current?.scrollIntoView({ inline: 'center', block: 'nearest' }) }, [pendingDay, logs.length])
  return (
    <section aria-label="Training days" className="flex gap-2 overflow-x-auto p-1">
      {logs.map((l) => l.status === 'present' ? (
        <button key={l.id} aria-pressed={selected === l.id} onClick={() => onSelect(l.id)} className={`${box} border-good/40 bg-good/12 ${selected === l.id ? 'ring-2 ring-good' : ''}`}>
          <span className="flex items-center gap-1 text-sm font-bold">Day {l.training_day}<Check className="size-3.5 text-good" /></span>
          <span>{formatDate(l.log_date).slice(0, 6)}, {l.score_total}/100</span>
        </button>
      ) : (
        <button key={l.id} aria-pressed={selected === l.id} onClick={() => onSelect(l.id)} className={`${box} border-warn/60 bg-warn/15 text-warn ${selected === l.id ? 'ring-2 ring-warn' : ''}`}>
          <span className="text-sm font-bold">STL Absent</span><span>{formatDate(l.log_date).slice(0, 6)}</span>
        </button>
      ))}
      {pendingDay && (
        <button ref={pendingRef} aria-pressed={!selected} onClick={() => onSelect(null)} className={`${box} border-accent bg-accent/20 ${!selected ? 'ring-2 ring-accent' : ''}`}>
          <span className="text-sm font-bold">Day {pendingDay}</span><span>Pending</span>
        </button>
      )}
      {pendingDay && Array.from({ length: TOTAL_DAYS - pendingDay }, (_, i) => (
        <span key={i} className={`${box} border-white/8 bg-white/4 text-muted`}><span className="text-sm font-bold">Day {pendingDay + i + 1}</span><span>Upcoming</span></span>
      ))}
    </section>
  )
}

function Checklist({ day, value, onToggle }) {
  const { title, items } = SYLLABUS[day - 1]
  const done = items.filter((_, i) => value[`${day}.${i + 1}`]).length
  return (
    <details open className="glass group">
      <summary className="flex list-none items-center gap-3 p-4 [&::-webkit-details-marker]:hidden">
        <span className="min-w-0 flex-1"><span className="block font-semibold">Day {day} OJT Checklist</span><span className="block text-sm text-muted">{title}</span></span>
        <span className={`rounded-full px-2.5 py-1 text-sm font-semibold tabular-nums ${done === items.length ? 'bg-good/20 text-good' : 'bg-white/10'}`}>{done}/{items.length}</span>
        <ChevronDown className="size-5 text-muted transition group-open:rotate-180" />
      </summary>
      <ul className="border-t border-white/8 p-2">
        {items.map(([topic, detail], i) => {
          const id = `${day}.${i + 1}`
          return (
            <li key={id}>
              <label className="flex gap-3 rounded-xl px-2.5 py-2.5 hover:bg-white/5">
                <input type="checkbox" className="mt-0.5 size-5 shrink-0 accent-[#30d158]" checked={!!value[id]} disabled={!onToggle} onChange={() => onToggle(id)} />
                <span><span className="block font-medium leading-snug">{topic}</span>{detail && <span className="block text-sm text-muted">{detail}</span>}</span>
              </label>
            </li>
          )
        })}
      </ul>
      {day === 1 && <div className="border-t border-white/8 p-4"><BrandTable /></div>}
    </details>
  )
}

function SavedDay({ log, logs, isAdmin, call, onChanged, onRemoved }) {
  const [edit, setEdit] = useState(null) // the admin's unsaved changes
  const [removing, setRemoving] = useState(false)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const run = async (action) => {
    setBusy(true)
    setError('')
    try { await action() } catch (e) { setError(e.message) }
    setBusy(false)
  }
  const save = () => run(async () => {
    await call('edit_day', { p_log_id: log.id, p_date: edit.date, p_scores: edit.scores, p_checklist: edit.checklist, p_remarks: edit.remarks })
    await onChanged()
    setEdit(null)
  })
  const remove = () => run(async () => { await call('remove_absence', { p_log_id: log.id }); await onRemoved() })

  if (log.status === 'stl_absent') {
    const next = logs.find((l) => l.status === 'present' && l.log_date > log.log_date)
    return (
      <section className="glass space-y-3 border-warn/50! p-5">
        <h3 className="flex items-center gap-2 text-lg font-semibold text-warn"><CalendarX className="size-5" />STL absent on {formatDate(log.log_date)}</h3>
        <p className="text-slate-300">{next ? `Day ${next.training_day} carried forward to ${formatDate(next.log_date)}.` : 'The pending day carries forward to the next active date.'}</p>
        <ErrorNote>{error}</ErrorNote>
        {isAdmin && (removing
          ? <div className="flex gap-2"><button className="btn-quiet" onClick={() => setRemoving(false)}>Keep it</button><button className="btn-primary" disabled={busy} onClick={remove}>Yes, remove absence</button></div>
          : <button className="btn-quiet" onClick={() => setRemoving(true)}><Trash2 className="size-4" />Remove absence</button>)}
      </section>
    )
  }
  if (edit) {
    return (
      <>
        <section className="glass flex flex-wrap items-end gap-3 p-4">
          <h3 className="min-w-48 flex-1 text-lg font-semibold">Editing Day {log.training_day}</h3>
          <div className="w-44"><Field label="Date"><input className="field" type="date" max={today()} value={edit.date} onChange={(e) => setEdit({ ...edit, date: e.target.value || log.log_date })} /></Field></div>
        </section>
        <DayForm day={log.training_day} value={edit} onChange={(patch) => setEdit({ ...edit, ...patch })}>
          <ErrorNote>{error}</ErrorNote>
          <div className="flex gap-2"><button className="btn-quiet flex-1" onClick={() => setEdit(null)}>Cancel</button><button className="btn-primary flex-1" disabled={busy} onClick={save}><Save className="size-4" />Save changes</button></div>
        </DayForm>
      </>
    )
  }
  return (
    <div className="grid items-start gap-4 lg:grid-cols-2">
      <Checklist day={log.training_day} value={log.checklist_status} />
      <section className="glass space-y-4 p-4 sm:p-5">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h3 className="text-lg font-semibold">Day {log.training_day}, {formatDate(log.log_date)}</h3>
            <p className="mt-0.5 flex items-center gap-1.5 text-sm text-good"><Lock className="size-3.5" />Saved and locked {savedAt(log.day_end_saved_at)}</p>
            {log.edited_at && <p className="text-sm text-warn">Edited by admin {savedAt(log.edited_at)}</p>}
          </div>
          <p className="tabular-nums"><b className="text-2xl">{log.score_total}</b><span className="text-muted">/100</span></p>
        </div>
        <dl className="space-y-2">{CATEGORIES.map((c) => <div key={c.key} className="flex justify-between border-b border-white/8 pb-2"><dt>{c.label}</dt><dd className="font-semibold tabular-nums">{log.score_breakdown[c.key]}/25</dd></div>)}</dl>
        <div><h4 className="text-sm text-muted">Remarks</h4><p className="whitespace-pre-wrap">{log.remarks || 'No remarks.'}</p></div>
        {isAdmin && <button className="btn-quiet w-full" onClick={() => setEdit({ date: log.log_date, scores: log.score_breakdown, checklist: log.checklist_status, remarks: log.remarks ?? '' })}><Pencil className="size-4" />Edit this day</button>}
      </section>
    </div>
  )
}

// Checklist, scores and remarks for one day. Children are the action buttons.
function DayForm({ day, value: { scores, checklist, remarks }, onChange, children }) {
  const total = CATEGORIES.reduce((n, c) => n + (scores[c.key] ?? 0), 0)
  return (
    <div className="grid items-start gap-4 lg:grid-cols-2">
      <Checklist day={day} value={checklist} onToggle={(id) => onChange({ checklist: { ...checklist, [id]: !checklist[id] } })} />
      <section className="glass space-y-5 p-4 sm:p-5">
        <div className="flex items-center justify-between"><h3 className="text-lg font-semibold">Field work score</h3><p className="tabular-nums"><b className="text-2xl">{total}</b><span className="text-muted">/100</span></p></div>
        {CATEGORIES.map((c) => <ScoreInput key={c.key} category={c} value={scores[c.key]} onChange={(v) => onChange({ scores: { ...scores, [c.key]: v } })} />)}
        <div>
          <Field label={`Day ${day} remarks`}><textarea className="field min-h-24" maxLength={2000} value={remarks} onChange={(e) => onChange({ remarks: e.target.value })} placeholder="How did the DSE do today?" /></Field>
          <div className="mt-2 flex flex-wrap gap-2">
            {CHIPS.map((chip) => <button key={chip} disabled={remarks.includes(chip)} onClick={() => onChange({ remarks: remarks.trim() ? `${remarks.trim()}, ${chip}` : chip })} className="rounded-full border border-white/12 bg-white/8 px-3 py-1.5 text-sm hover:bg-white/15">+ {chip}</button>)}
          </div>
        </div>
        {children}
      </section>
    </div>
  )
}

function PendingDay({ dse, logs, day, isAdmin, call, onSaved }) {
  // Unsaved work is kept on this device until Day End Save.
  const draftKey = `dse-draft:${dse.id}:${day}`
  const [draft, setDraft] = useState(() => { try { return JSON.parse(localStorage.getItem(draftKey)) } catch { return null } })
  const { scores = {}, checklist = {}, remarks = '' } = draft ?? {}
  const update = (patch) => {
    const next = { scores, checklist, remarks, ...patch }
    setDraft(next)
    try { localStorage.setItem(draftKey, JSON.stringify(next)) } catch { /* storage full or blocked: the draft still works until reload */ }
  }

  const now = today()
  const openDate = nextOpenDate(dse, now)
  const [pickedDate, setPickedDate] = useState(null)
  const date = pickedDate ?? now
  const minDate = dse.training_start_date
  const taken = logs.some((l) => l.log_date === date)
  const sunday = dse.skip_sundays && isSunday(date)
  const blocked = taken || sunday
  const canLog = minDate <= now
  const tooEarly = dse.last_present_date && date <= dse.last_present_date

  const [confirm, setConfirm] = useState(null) // 'save' | 'absent'
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const total = CATEGORIES.reduce((n, c) => n + (scores[c.key] ?? 0), 0)
  const scored = CATEGORIES.every((c) => scores[c.key] !== undefined)
  const items = SYLLABUS[day - 1].items.length
  const ticked = Object.values(checklist).filter(Boolean).length

  const ask = (kind) => {
    if (kind === 'save' && !scored) return setError('Score all 4 categories before Day End Save.')
    setError('')
    setConfirm(kind)
  }
  const run = async () => {
    setBusy(true)
    try {
      if (confirm === 'absent') await call('mark_stl_absent', { p_dse_id: dse.id, p_date: date })
      else {
        await call('save_day', { p_dse_id: dse.id, p_date: date, p_day: day, p_scores: scores, p_checklist: checklist, p_remarks: remarks })
        localStorage.removeItem(draftKey)
      }
      setPickedDate(null)
      await onSaved()
    } catch (e) { setError(e.message) }
    setConfirm(null)
    setBusy(false)
  }

  return (
    <>
      <section className="glass flex flex-wrap items-end gap-3 p-4">
        <div className="min-w-48 flex-1">
          <h3 className="text-lg font-semibold">Day {day} of {TOTAL_DAYS}</h3>
          <p className="text-sm text-muted">
            {!canLog ? `Training starts on ${formatDate(minDate)}.`
              : taken && date === now ? `Today is already logged. Day ${day} opens on ${formatDate(openDate)}.`
              : sunday ? `Sundays are not training days. ${date === now ? `Day ${day} opens on ${formatDate(openDate)}.` : 'Choose another date.'}`
              : taken ? 'This date is already logged. Choose another date.'
              : isAdmin ? 'Only the STL can score a day. You can mark an STL absence.'
              : tooEarly ? `Day ${day} must be after ${formatDate(dse.last_present_date)}. You can still mark this date as STL absent.`
              : 'If you were absent, mark it here and this day carries forward.'}
          </p>
        </div>
        {canLog && <>
          <div className="w-44"><Field label="Date"><input className="field" type="date" min={minDate} max={now} value={date} onChange={(e) => setPickedDate(e.target.value || null)} /></Field></div>
          <button className="btn border border-warn/60 bg-warn/15 py-3 text-warn hover:bg-warn/25" disabled={blocked || busy} onClick={() => ask('absent')}><CalendarX className="size-4" />Mark STL Absent</button>
        </>}
      </section>
      <ErrorNote>{error}</ErrorNote>

      {isAdmin ? <Checklist day={day} value={{}} /> : (
        <DayForm day={day} value={{ scores, checklist, remarks }} onChange={update}>
          <button className="btn-primary w-full py-3.5 text-base" disabled={!canLog || blocked || tooEarly || busy} onClick={() => ask('save')}><Save className="size-5" />Day End Save</button>
        </DayForm>
      )}

      {confirm && (
        <Modal title={confirm === 'save' ? `Save and lock Day ${day}?` : 'Mark STL absent?'} onClose={() => setConfirm(null)}>
          <p className="text-slate-300">
            {confirm === 'save'
              ? `Score ${total}/100 for ${formatDate(date)}, with ${ticked} of ${items} checklist items done. You cannot change it after saving.`
              : `${formatDate(date)} will be locked as STL absent. Day ${day} carries forward and training ends one training day later.`}
          </p>
          <div className="mt-5 flex gap-2">
            <button className="btn-quiet flex-1" onClick={() => setConfirm(null)}>Cancel</button>
            <button className="btn-primary flex-1" disabled={busy} onClick={run}>{confirm === 'save' ? 'Save and lock' : 'Mark absent'}</button>
          </div>
        </Modal>
      )}
    </>
  )
}

function ScoreInput({ category, value, onChange }) {
  const id = `score-${category.key}`
  return (
    <div>
      <div className="flex items-baseline justify-between gap-2"><label htmlFor={id} className="font-medium">{category.label} <span className="text-sm font-normal text-muted">{category.hint}</span></label><span className="shrink-0 tabular-nums"><b>{value ?? '–'}</b><span className="text-muted">/25</span></span></div>
      <input id={id} type="range" min="0" max="25" value={value ?? 0} onChange={(e) => onChange(Number(e.target.value))} className="my-2 h-6 w-full accent-[#0a84ff]" />
      <div className="grid grid-cols-6 gap-1.5">{[0, 5, 10, 15, 20, 25].map((n) => <button key={n} aria-label={`${category.label} ${n}`} aria-pressed={value === n} onClick={() => onChange(n)} className={`rounded-lg border py-1.5 text-sm tabular-nums ${value === n ? 'border-accent bg-[#0071e3] font-bold' : 'border-white/10 bg-white/5 hover:bg-white/12'}`}>{n}</button>)}</div>
    </div>
  )
}
