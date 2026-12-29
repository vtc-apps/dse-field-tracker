import { useState } from 'react'
import { CircleCheck, Download, Flag, Search, UserPlus } from 'lucide-react'
import { TOTAL_DAYS, attentionFlags, avgScore, buildCsv, formatDate, projectedCompletion, summariseStls, today } from '../lib/training.js'
import AssignModal from './AssignModal.jsx'
import { ProgressBar, Tabs } from './ui.jsx'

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
      <div className="grid grid-cols-2 gap-3 md:grid-cols-5">
        <Tile label="Total DSEs" value={dses.length} onClick={() => show({})} />
        <Tile label="In training" value={dses.filter((d) => d.status === 'active').length} onClick={() => show({ status: 'active' })} />
        <Tile label="Completed" value={dses.filter((d) => d.status === 'completed').length} onClick={() => show({ status: 'completed' })} />
        <Tile label="Avg daily score" value={pct(avgScore(dses))} />
        <Tile label="Need attention" value={flagged.length} alert={flagged.length > 0} onClick={() => show({ flagged: true })} />
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <Tabs value={tab} onChange={setTab} tabs={[{ id: 'stl', label: `STL-Wise (${stls.length})` }, { id: 'dse', label: `DSE-Wise (${dses.length})` }]} />
        <div className="flex gap-2">
          <button className="btn-quiet" onClick={exportCsv}><Download className="size-4" />Export CSV</button>
          <button className="btn-primary" onClick={() => { setDone(''); setAssigning(true) }}><UserPlus className="size-4" />Assign New DSE</button>
        </div>
      </div>
      {done && <p role="status" className="flex items-center gap-2 rounded-xl border border-good/40 bg-good/15 px-3.5 py-2.5 text-sm"><CircleCheck className="size-4 text-good" />{done}</p>}

      {tab === 'stl'
        ? <StlTable rows={summariseStls(stls, dses)} onPick={(s) => show({ stl: s.id })} />
        : <DseTable stls={stls} dses={dses} filters={filters} setFilters={setFilters} onOpen={onOpen} />}

      {assigning && <AssignModal stls={stls} sections={unique(dses.map((d) => d.section))} call={call} onClose={() => setAssigning(false)}
        onDone={(message) => { setAssigning(false); setDone(message); refresh() }} />}
    </>
  )
}

function Tile({ label, value, alert, onClick }) {
  const Tag = onClick ? 'button' : 'div'
  return (
    <Tag onClick={onClick} className={`glass px-4 py-3 text-left ${alert ? 'border-bad/50!' : ''} ${onClick ? 'transition hover:bg-white/10' : ''}`}>
      <span className="block text-xs text-muted">{label}</span>
      <span className={`text-2xl font-bold tabular-nums ${alert ? 'text-bad' : ''}`}>{value}</span>
    </Tag>
  )
}

const Table = ({ head, children }) => (
  <div className="glass overflow-x-auto">
    <table className="w-full text-left text-sm">
      <thead className="text-xs text-muted"><tr>{head.map((h) => <th key={h} className="px-3 py-2.5 font-medium whitespace-nowrap">{h}</th>)}</tr></thead>
      <tbody className="[&_td]:border-t [&_td]:border-white/8 [&_td]:px-3 [&_td]:py-2.5 [&_td]:whitespace-nowrap [&_td]:tabular-nums">{children}</tbody>
    </table>
  </div>
)

function StlTable({ rows, onPick }) {
  return (
    <Table head={['STL', 'Branch', 'Assigned DSEs', 'Active', 'Completed', 'STL absent days', 'Avg score']}>
      {rows.map((s) => (
        <tr key={s.id} className="hover:bg-white/5">
          <td><button className="font-semibold hover:underline" onClick={() => onPick(s)}>{s.name}</button></td>
          <td>{s.branch}</td><td>{s.assigned}</td><td>{s.active}</td><td>{s.completed}</td>
          <td className={s.absent ? 'font-semibold text-warn' : ''}>{s.absent}</td>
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
        <label className="relative col-span-2 md:col-span-1">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted" />
          <input className="field pl-9" type="search" aria-label="Search DSEs" placeholder="Search code, name, mobile" value={filters.q} onChange={set('q')} />
        </label>
        <Select label="Branch" all="All branches" value={filters.branch} onChange={set('branch')} options={unique(stls.map((s) => s.branch))} />
        <Select label="STL" all="All STLs" value={filters.stl} onChange={set('stl')} options={stls.map((s) => [s.id, s.name])} />
        <Select label="Section" all="All sections" value={filters.section} onChange={set('section')} options={unique(dses.map((d) => d.section))} />
        <Select label="Status" all="All statuses" value={filters.status} onChange={set('status')} options={[['active', 'In progress'], ['completed', 'Completed']]} />
        <button className={`btn border ${filters.flagged ? 'border-bad bg-bad/25' : 'border-white/12 bg-white/8'}`} aria-pressed={filters.flagged} onClick={() => setFilters({ ...filters, flagged: !filters.flagged })}><Flag className="size-4" />Needs attention</button>
      </div>
      {!shown.length ? <p className="glass p-8 text-center text-muted">{dses.length ? 'No DSEs match these filters.' : 'No DSEs yet. Use Assign New DSE to add the first one.'}</p> : (
        <Table head={['DSE', 'Mobile', 'STL', 'Section', 'DOJ', 'Progress', 'STL absent', 'Projected completion', 'Score', 'Attention']}>
          {shown.map((d) => {
            const flags = attentionFlags(d)
            return (
              <tr key={d.id} className={flags.length ? 'bg-bad/10 hover:bg-bad/15' : 'hover:bg-white/5'}>
                <td><button className="text-left font-semibold hover:underline" onClick={() => onOpen(d)}>{d.name}</button><span className="block text-xs text-muted">{d.emp_code}</span></td>
                <td>{d.mobile}</td>
                <td>{stlById[d.stl_id].name}<span className="block text-xs text-muted">{stlById[d.stl_id].branch}</span></td>
                <td>{d.section}</td><td>{formatDate(d.date_of_joining)}</td>
                <td className="min-w-32"><span className="mb-1 block">{d.days_done}/{TOTAL_DAYS}{d.status === 'completed' && <span className="text-good"> Completed</span>}</span><ProgressBar dse={d} /></td>
                <td className={d.absent_count ? 'font-semibold text-warn' : ''}>{d.absent_count}</td>
                <td>{formatDate(projectedCompletion(d))}</td>
                <td><b>{d.total_score}</b><span className="text-muted">/1200</span></td>
                <td>{flags.map((f) => <span key={f} className="mr-1 inline-flex items-center gap-1 rounded-full bg-bad/20 px-2 py-0.5 text-xs font-medium text-[#ffb3ae]"><Flag className="size-3" />{f}</span>)}</td>
              </tr>
            )
          })}
        </Table>
      )}
    </>
  )
}

const Select = ({ label, all, options, ...props }) => (
  <select className="field" aria-label={label} {...props}>
    <option value="">{all}</option>
    {options.map((o) => { const [value, text] = Array.isArray(o) ? o : [o, o]; return <option key={value} value={value}>{text}</option> })}
  </select>
)
