import { useState } from 'react'
import { CalendarCheck, CalendarX, ChevronRight, Eye, Phone, Sparkles } from 'lucide-react'
import { TOTAL_DAYS, attentionFlags, formatDate, projectedCompletion } from '../lib/training.js'
import { ProgressBar, Tabs } from './ui.jsx'

const FILTERS = {
  all: () => true,
  new: (d) => d.is_new,
  active: (d) => d.status === 'active',
  completed: (d) => d.status === 'completed',
}

export default function StlDashboard({ dses, onOpen, onSeen }) {
  const [tab, setTab] = useState('all')
  const count = (id) => dses.filter(FILTERS[id]).length
  const fresh = count('new')
  const current = tab === 'new' && !fresh ? 'all' : tab // the NEW tab goes away once all are seen
  const shown = dses.filter(FILTERS[current])

  return (
    <>
      <Tabs value={current} onChange={setTab} tabs={[
        { id: 'all', label: `ALL (${dses.length})` },
        ...(fresh ? [{ id: 'new', label: <><Sparkles className="size-4" /> NEW ASSIGNED ({fresh})</>, glow: true }] : []),
        { id: 'active', label: `In Progress (${count('active')})` },
        { id: 'completed', label: `Completed (${count('completed')})` },
      ]} />
      {!shown.length && <p className="glass p-8 text-center text-muted">{dses.length ? 'No DSEs in this tab.' : 'No DSEs are assigned to you yet. New ones appear here as soon as the admin assigns them.'}</p>}
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
        {shown.map((d) => <DseCard key={d.id} dse={d} onOpen={() => onOpen(d)} onSeen={() => onSeen(d)} />)}
      </div>
    </>
  )
}

function DseCard({ dse, onOpen, onSeen }) {
  const flags = attentionFlags(dse)
  return (
    <article className={`glass flex flex-col gap-3 p-4 ${dse.is_new ? 'border-bad/60!' : ''}`}>
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <h2 className="truncate text-lg font-semibold leading-tight">{dse.name}</h2>
          <p className="text-sm text-muted">{dse.emp_code}, {dse.section}</p>
        </div>
        {dse.is_new && <span className="glow shrink-0 rounded-full border border-bad bg-bad/20 px-2.5 py-1 text-[0.7rem] font-bold">NEWLY ASSIGNED</span>}
      </div>
      <div>
        <div className="mb-1.5 flex justify-between text-sm"><span className="font-medium">{dse.days_done}/{TOTAL_DAYS} Days</span><span className="tabular-nums"><b>{dse.total_score}</b><span className="text-muted">/1200</span></span></div>
        <ProgressBar dse={dse} />
      </div>
      <dl className="grid grid-cols-2 gap-x-3 gap-y-2 text-sm">
        <Fact label="Mobile"><a href={`tel:+91${dse.mobile}`} className="inline-flex items-center gap-1.5 text-[#5eb1ff]"><Phone className="size-3.5" />{dse.mobile}</a></Fact>
        <Fact label="Date of joining">{formatDate(dse.date_of_joining)}</Fact>
        <Fact label="STL absent days"><span className={`inline-flex items-center gap-1.5 ${dse.absent_count ? 'text-warn' : ''}`}><CalendarX className="size-3.5" />{dse.absent_count}</span></Fact>
        <Fact label={dse.status === 'completed' ? 'Completed on' : 'Projected completion'}><span className="inline-flex items-center gap-1.5"><CalendarCheck className="size-3.5" />{formatDate(projectedCompletion(dse))}</span></Fact>
      </dl>
      {flags.length > 0 && <p className="text-sm font-medium text-bad">{flags.join(', ')}</p>}
      <div className="mt-auto flex gap-2">
        {dse.is_new && <button className="btn-quiet flex-1" onClick={onSeen}><Eye className="size-4" />Mark as Seen</button>}
        <button className="btn-primary flex-1" onClick={onOpen}>{dse.status === 'completed' ? 'View record' : 'Open tracker'}<ChevronRight className="size-4" /></button>
      </div>
    </article>
  )
}

const Fact = ({ label, children }) => <div><dt className="text-xs text-muted">{label}</dt><dd className="tabular-nums">{children}</dd></div>
