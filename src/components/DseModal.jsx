import { useState } from 'react'
import { Save, UserPlus } from 'lucide-react'
import { today } from '../lib/training.js'
import { ErrorNote, Field, Modal } from './ui.jsx'

export const PRESET_SECTIONS = ['Batch 1', 'Batch 2', 'Batch 3', 'Retail Route', 'Wholesale Route']
const CUSTOM = '__custom'

// Assigns a new DSE, or edits the one passed as `dse`.
export default function DseModal({ dse, stls, sections, call, onDone, onClose }) {
  const [form, setForm] = useState(dse
    ? { code: dse.emp_code, name: dse.name, mobile: dse.mobile, section: dse.section, custom: '', branch: '', stl: dse.stl_id, doj: dse.date_of_joining, start: dse.training_start_date }
    : { code: '', name: '', mobile: '', section: PRESET_SECTIONS[0], custom: '', branch: '', stl: '', doj: today(), start: today() })
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const set = (key) => (e) => { setForm({ ...form, [key]: e.target.value, ...(key === 'branch' && { stl: '' }) }); setError('') }
  const branches = [...new Set(stls.map((s) => s.branch))].sort()
  const options = stls.filter((s) => !form.branch || s.branch === form.branch)

  const submit = async (e) => {
    e.preventDefault()
    if (form.start < form.doj) return setError('Training cannot start before the date of joining.')
    setBusy(true)
    try {
      await call(dse ? 'update_dse' : 'assign_dse', {
        ...(dse && { p_dse_id: dse.id }),
        p_emp_code: form.code, p_name: form.name, p_mobile: form.mobile, p_section: form.section === CUSTOM ? form.custom : form.section,
        p_stl_id: form.stl, p_date_of_joining: form.doj, p_training_start_date: form.start,
      })
      await onDone(`${form.name.trim()} is assigned to ${stls.find((s) => s.id === form.stl).name}.`)
    } catch (err) { setError(err.message); setBusy(false) }
  }

  return (
    <Modal title={dse ? 'Edit DSE' : 'Assign New DSE'} onClose={onClose}>
      <form onSubmit={submit} className="grid gap-4 sm:grid-cols-2">
        <Field label="Employee code"><input className="field uppercase" required minLength={2} maxLength={20} pattern="\s*[A-Za-z0-9\/\-]+\s*" title="Letters, numbers, / and - only" value={form.code} onChange={set('code')} /></Field>
        <Field label="Full name"><input className="field" required minLength={2} maxLength={80} value={form.name} onChange={set('name')} /></Field>
        <Field label="Mobile number"><input className="field" required type="tel" inputMode="numeric" maxLength={10} pattern="[6-9][0-9]{9}" title="10-digit mobile number" value={form.mobile} onChange={set('mobile')} /></Field>
        <Field label="Section / batch">
          <select className="field" value={form.section} onChange={set('section')}>
            {[...new Set([...PRESET_SECTIONS, ...sections])].map((s) => <option key={s}>{s}</option>)}
            <option value={CUSTOM}>Custom name</option>
          </select>
        </Field>
        {form.section === CUSTOM && <div className="sm:col-span-2"><Field label="Custom section, batch or route name"><input className="field" required maxLength={60} value={form.custom} onChange={set('custom')} autoFocus /></Field></div>}
        <Field label="Branch filter"><select className="field" value={form.branch} onChange={set('branch')}><option value="">All branches</option>{branches.map((b) => <option key={b}>{b}</option>)}</select></Field>
        <Field label="STL"><select className="field" required value={form.stl} onChange={set('stl')}><option value="">Select STL</option>{options.map((s) => <option key={s.id} value={s.id}>{s.name} ({s.branch})</option>)}</select></Field>
        <Field label="Date of joining (DOJ)"><input className="field" required type="date" value={form.doj} onChange={set('doj')} /></Field>
        <Field label="Training start date"><input className="field" required type="date" min={form.doj} value={form.start} onChange={set('start')} /></Field>
        <div className="space-y-3 sm:col-span-2">
          {dse && form.stl !== dse.stl_id && <p className="text-sm text-warn">The new STL gets a NEW ASSIGNED alert, and the current STL loses access to this DSE.</p>}
          <ErrorNote>{error}</ErrorNote>
          <button className="btn-primary w-full py-3 text-base" disabled={busy}>{dse ? <><Save className="size-4" />Save changes</> : <><UserPlus className="size-4" />Assign DSE</>}</button>
        </div>
      </form>
    </Modal>
  )
}
