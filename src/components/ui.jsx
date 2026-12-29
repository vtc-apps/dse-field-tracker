import { useEffect, useRef } from 'react'
import { X } from 'lucide-react'
import { t } from '../lib/i18n.js'
import { TOTAL_DAYS } from '../lib/training.js'

export const Loading = () => <p role="status" className="py-20 text-center text-muted">{t('Loading…')}</p>

export const ErrorNote = ({ children }) => children
  ? <p role="alert" className="border-l-4 border-bad bg-bad-bg px-3 py-2 text-[0.95rem] font-medium text-bad">{t(children)}</p>
  : null

export const Field = ({ label, children }) => (
  <label className="block"><span className="mb-1 block text-sm font-semibold">{t(label)}</span>{children}</label>
)

// Twelve boxes, one per training day, filled in as days are saved.
export function DayBoxes({ dse }) {
  return (
    <div className="flex gap-[3px]" role="img" aria-label={t(`${dse.days_done} of ${TOTAL_DAYS} days done`)}>
      {Array.from({ length: TOTAL_DAYS }, (_, i) => <span key={i} className={`h-2.5 flex-1 border ${i < dse.days_done ? 'border-bright bg-bright' : 'border-line bg-white'}`} />)}
    </div>
  )
}

// Each button is written in its own language, so either reader can find it.
export const LangToggle = ({ value, onChange }) => (
  <div className="flex shrink-0 border border-brand" role="group" aria-label="Language / भाषा">
    {[['en', 'English', 'EN'], ['hi', 'हिंदी', 'हिंदी']].map(([id, label, short]) => (
      <button key={id} type="button" lang={id} aria-label={label} aria-pressed={value === id} onClick={() => onChange(id)}
        className={`px-2.5 py-1 text-sm font-semibold sm:px-3 ${value === id ? 'bg-brand text-white' : 'bg-white text-brand hover:bg-tint'}`}>
        <span className="hidden sm:inline">{label}</span><span className="sm:hidden">{short}</span>
      </button>
    ))}
  </div>
)

export function Modal({ title, onClose, children, wide }) {
  const ref = useRef(null)
  useEffect(() => { ref.current.showModal() }, [])
  return (
    <dialog ref={ref} onClose={onClose} aria-label={t(title)}
      className={`m-auto max-h-[92dvh] w-[calc(100%-1.5rem)] flex-col overflow-hidden rounded-[3px] bg-white text-ink open:flex ${wide ? 'max-w-5xl' : 'max-w-xl'}`}>
      <div className="flex items-center justify-between gap-3 bg-brand py-2.5 pr-2.5 pl-5 text-white">
        <h2 className="text-xl font-semibold">{t(title)}</h2>
        <button className="p-2 hover:bg-brand-dark focus-visible:outline-white" onClick={() => ref.current.close()} aria-label={t('Close')}><X className="size-5" /></button>
      </div>
      <div className="overflow-y-auto p-5">{children}</div>
    </dialog>
  )
}

export function Tabs({ tabs, value, onChange }) {
  return (
    <div className="flex gap-6 overflow-x-auto border-b border-line" role="tablist">
      {tabs.map(({ id, label, blink }) => (
        <button key={id} role="tab" aria-selected={value === id} onClick={() => onChange(id)}
          className={`-mb-px shrink-0 border-b-[3px] py-2 font-semibold whitespace-nowrap ${value === id ? 'border-brand text-ink' : 'border-transparent text-muted hover:text-ink'}`}>
          <span className={blink ? 'blink px-2 py-1' : ''}>{t(label)}</span>
        </button>
      ))}
    </div>
  )
}
