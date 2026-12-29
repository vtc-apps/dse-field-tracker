import { useState } from 'react'
import { TOTAL_DAYS, attentionFlags, avgScore, buildCsv, projectedCompletion, summariseStls, today } from '../lib/training.js'
import { date, t } from '../lib/i18n.js'
import DseModal from './DseModal.jsx'
import { DayBoxes, Tabs } from './ui.jsx'

const pct = (n) => (n === null ? '–' : `${n}%`)
const unique = (list) => [...new Set(list)].sort()

export default function AdminDashboard({ data: { stls, dses }, call, refresh, onOpen }) {
  const [tab, setTab] = useState('stl')
  const [assigning, setAssigning] = useState(false)
  const [done, setDone] = useState('')
  const [filters, setFilters] = useState({ q: '', branch: '', stl: '', section: '', status: '', flagged: false })
  const flagged = dses.filter((d) => attentionFlags(d).length)

  const exportCsv = () => {
    const link = document.createElement('a')
    link.href = URL.createObjectURL(new Blob([buildCsv(stls, dses)], { type: 'text/csv;charset=utf-8' }))
    link.download = `dse-ojt-report-${today()}.csv`
    link.click()
    setTimeout(() => URL.revokeObjectURL(link.href), 1000)
  }
  const show = (extra) => { setFilters({ q: '', branch: '', stl: '', section: '', status: '', flagged: false, ...extra }); setTab('dse') }

  return (
    <>
      <div className="sheet grid grid-cols-2 gap-px bg-line! md:grid-cols-5">
        <Tile label="Total DSEs" value={dses.length} onClick={() => show({})} />
        <Tile label="In training" value={dses.filter((d) => d.status === 'active').length} onClick={() => show({ status: 'active' })} />
        <Tile label="Completed" value={dses.filter((d) => d.status === 'completed').length} onClick={() => show({ status: 'completed' })} />
        <Tile label="Avg daily score" value={pct(avgScore(dses))} />
        <Tile label="Need attention" value={flagged.length} alert={flagged.length > 0} onClick={() => show({ flagged: true })} />
      </div>

      <div className="flex flex-wrap-reverse items-end justify-between gap-3">
        <Tabs value={tab} onChange={setTab} tabs={[{ id: 'stl', label: `STL-Wise (${stls.length})` }, { id: 'dse', label: `DSE-Wise (${dses.length})` }]} />
        <div className="flex gap-2">
          <button className="btn-quiet" onClick={exportCsv}>{t('Export CSV')}</button>
          <button className="btn-primary" onClick={() => { setDone(''); setAssigning(true) }}>{t('Assign New DSE')}</button>
        </div>
      </div>
      {done && <p role="status" className="border-l-4 border-brand bg-tint px-3 py-2 font-medium">{t(done)}</p>}

      {tab === 'stl'
        ? <StlTable rows={summariseStls(stls, dses)} onPick={(s) => show({ stl: s.id })} />
        : <DseTable stls={stls} dses={dses} filters={filters} setFilters={setFilters} onOpen={onOpen} />}

      {assigning && <DseModal stls={stls} sections={unique(dses.map((d) => d.section))} call={call} onClose={() => setAssigning(false)}
        onDone={(message) => { setAssigning(false); setDone(message); refresh() }} />}
    </>
  )
}

function Tile({ label, value, alert, onClick }) {
  const Tag = onClick ? 'button' : 'div'
  return (
    <Tag onClick={onClick} className={`bg-white px-4 py-2.5 text-left last:max-md:col-span-2 ${onClick ? 'hover:bg-tint' : ''}`}>
      <span className="block text-sm text-muted">{t(label)}</span>
      <span className={`num text-3xl leading-tight font-bold ${alert ? 'text-bad' : ''}`}>{value}</span>
    </Tag>
  )
}

const Table = ({ head, children }) => (
  <div className="sheet overflow-x-auto">
    <table className="w-full text-left">
      <thead className="bg-brand text-sm text-white"><tr>{head.map((h) => <th key={h} className="px-3 py-2 font-semibold whitespace-nowrap">{t(h)}</th>)}</tr></thead>
      <tbody className="[&_td]:border-t [&_td]:border-line [&_td]:px-3 [&_td]:py-2 [&_td]:whitespace-nowrap [&_td]:tabular-nums">{children}</tbody>
    </table>
  </div>
)

function StlTable({ rows, onPick }) {
  return (
    <Table head={['STL', 'Branch', 'Assigned DSEs', 'Active', 'Completed', 'STL absent days', 'Avg score']}>
      {rows.map((s) => (
        <tr key={s.id} className="hover:bg-tint">
          <td><button className="font-semibold text-brand hover:underline" onClick={() => onPick(s)}>{s.name}</button></td>
          <td>{s.branch}</td><td>{s.assigned}</td><td>{s.active}</td><td>{s.completed}</td>
          <td>{s.absent ? <span className="bg-warn-bg px-1.5 font-semibold">{s.absent}</span> : 0}</td>
          <td className={s.avg !== null && s.avg < 50 ? 'font-semibold text-bad' : ''}>{pct(s.avg)}</td>
        </tr>
      ))}
    </Table>
  )
}

function DseTable({ stls, dses, filters, setFilters, onOpen }) {
  const stlById = Object.fromEntries(stls.map((s) => [s.id, s]))
  const set = (key) => (e) => setFilters({ ...filters, [key]: e.target.value })
  const q = filters.q.trim().toLowerCase()
  const shown = dses.filter((d) => {
    const stl = stlById[d.stl_id]
    return (!q || `${d.emp_code} ${d.name} ${d.mobile} ${stl.name}`.toLowerCase().includes(q))
      && (!filters.branch || stl.branch === filters.branch)
      && (!filters.stl || d.stl_id === filters.stl)
      && (!filters.section || d.section === filters.section)
      && (!filters.status || d.status === filters.status)
      && (!filters.flagged || attentionFlags(d).length)
  })
  return (
    <>
      <div className="grid grid-cols-2 gap-2 md:grid-cols-3 xl:grid-cols-6">
        <label className="col-span-2 md:col-span-1">
          <input className="field" type="search" aria-label={t('Search DSEs')} placeholder={t('Search code, name, mobile')} value={filters.q} onChange={set('q')} />
        </label>
        <Select label="Branch" all="All branches" value={filters.branch} onChange={set('branch')} options={unique(stls.map((s) => s.branch))} />
        <Select label="STL" all="All STLs" value={filters.stl} onChange={set('stl')} options={stls.map((s) => [s.id, s.name])} />
        <Select label="Section" all="All sections" value={filters.section} onChange={set('section')} options={unique(dses.map((d) => d.section))} />
        <Select label="Status" all="All statuses" value={filters.status} onChange={set('status')} options={[['active', t('In progress')], ['completed', t('Completed')]]} />
        <button className={filters.flagged ? 'btn border-bad bg-bad text-white' : 'btn-quiet'} aria-pressed={filters.flagged} onClick={() => setFilters({ ...filters, flagged: !filters.flagged })}>{t('Needs attention')}</button>
      </div>
      {!shown.length ? <p className="sheet p-8 text-center text-muted">{t(dses.length ? 'No DSEs match these filters.' : 'No DSEs yet. Use Assign New DSE to add the first one.')}</p> : (
        <Table head={['DSE', 'Mobile', 'STL', 'Section', 'DOJ', 'Progress', 'STL absent', 'Projected completion', 'Score', 'Attention']}>
          {shown.map((d) => {
            const flags = attentionFlags(d)
            return (
              <tr key={d.id} className={flags.length ? 'bg-bad-bg/60 hover:bg-bad-bg' : 'hover:bg-tint'}>
                <td><button className="text-left font-semibold text-brand hover:underline" onClick={() => onOpen(d)}>{d.name}</button><span className="block text-sm text-muted">{d.emp_code}</span></td>
                <td>{d.mobile}</td>
                <td>{stlById[d.stl_id].name}<span className="block text-sm text-muted">{stlById[d.stl_id].branch}</span></td>
                <td>{d.section}</td><td>{date(d.date_of_joining)}</td>
                <td className="min-w-32"><span className="mb-1 block">{d.days_done}/{TOTAL_DAYS}{d.status === 'completed' && <span className="font-semibold text-brand"> {t('Completed')}</span>}</span><DayBoxes dse={d} /></td>
                <td>{d.absent_count ? <span className="bg-warn-bg px-1.5 font-semibold">{d.absent_count}</span> : 0}</td>
                <td>{date(projectedCompletion(d))}</td>
                <td><b>{d.total_score}</b><span className="text-muted">/1200</span></td>
                <td>{flags.map((f) => <span key={f} className="block font-semibold text-bad">{t(f)}</span>)}</td>
              </tr>
            )
          })}
        </Table>
      )}
    </>
  )
}

const Select = ({ label, all, options, ...props }) => (
  <select className="field" aria-label={t(label)} {...props}>
    <option value="">{t(all)}</option>
    {options.map((o) => { const [value, text] = Array.isArray(o) ? o : [o, o]; return <option key={value} value={value}>{text}</option> })}
  </select>
)
