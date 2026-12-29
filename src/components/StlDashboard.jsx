import { useState } from 'react'
import { TOTAL_DAYS, attentionFlags, projectedCompletion } from '../lib/training.js'
import { date, t } from '../lib/i18n.js'
import { DayBoxes, Tabs } from './ui.jsx'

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
        ...(fresh ? [{ id: 'new', label: `NEW ASSIGNED (${fresh})`, blink: true }] : []),
        { id: 'active', label: `In Progress (${count('active')})` },
        { id: 'completed', label: `Completed (${count('completed')})` },
      ]} />
      {!shown.length && <p className="sheet p-8 text-center text-muted">{t(dses.length ? 'No DSEs in this tab.' : 'No DSEs are assigned to you yet. New ones appear here as soon as the admin assigns them.')}</p>}
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
        {shown.map((d) => <DseCard key={d.id} dse={d} onOpen={() => onOpen(d)} onSeen={() => onSeen(d)} />)}
      </div>
    </>
  )
}

function DseCard({ dse, onOpen, onSeen }) {
  const flags = attentionFlags(dse)
  return (
    <article className={`sheet flex flex-col border-t-4 ${dse.is_new ? 'border-t-bad' : dse.status === 'completed' ? 'border-t-line' : 'border-t-bright'}`}>
      <div className="flex items-start justify-between gap-2 px-4 pt-3">
        <div className="min-w-0">
          <h2 className="truncate text-xl leading-tight font-bold">{dse.name}</h2>
          <p className="text-muted">{dse.emp_code}, {dse.section}</p>
        </div>
        {dse.is_new && <span className="blink shrink-0 px-2 py-0.5 text-xs font-bold">{t('NEWLY ASSIGNED')}</span>}
      </div>
      <div className="px-4 py-3">
        <div className="mb-1.5 flex items-baseline justify-between"><span className="num text-lg font-semibold">{t(`${dse.days_done}/${TOTAL_DAYS} Days`)}</span><span className="num text-lg font-semibold">{dse.total_score}<span className="text-muted">/1200</span></span></div>
        <DayBoxes dse={dse} />
      </div>
      <dl className="px-4 pb-3">
        <Fact label="Mobile"><a href={`tel:+91${dse.mobile}`}>{dse.mobile}</a></Fact>
        <Fact label="Date of joining">{date(dse.date_of_joining)}</Fact>
        <Fact label="STL absent days"><span className={dse.absent_count ? 'bg-warn-bg px-1.5' : ''}>{dse.absent_count}</span></Fact>
        <Fact label={dse.status === 'completed' ? 'Completed on' : 'Projected completion'}>{date(projectedCompletion(dse))}</Fact>
      </dl>
      {flags.length > 0 && <p className="bg-bad-bg px-4 py-1.5 font-semibold text-bad">{flags.map(t).join(', ')}</p>}
      <div className="mt-auto flex gap-2 p-4 pt-3">
        {dse.is_new && <button className="btn-quiet flex-1" onClick={onSeen}>{t('Mark as Seen')}</button>}
        <button className="btn-primary flex-1" onClick={onOpen}>{t(dse.status === 'completed' ? 'View record' : 'Open tracker')}</button>
      </div>
    </article>
  )
}

const Fact = ({ label, children }) => <div className="flex justify-between gap-3 border-t border-line py-1.5"><dt className="text-muted">{t(label)}</dt><dd className="font-medium tabular-nums">{children}</dd></div>
