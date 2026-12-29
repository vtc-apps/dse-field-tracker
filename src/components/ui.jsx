import { useEffect, useRef } from 'react'
import { CircleAlert, LoaderCircle, X } from 'lucide-react'
import { TOTAL_DAYS } from '../lib/training.js'

export const Loading = () => (
  <p role="status" className="flex items-center justify-center gap-2 py-20 text-muted"><LoaderCircle className="size-5 animate-spin" /> Loading</p>
)

export const ErrorNote = ({ children }) => children
  ? <p role="alert" className="flex items-center gap-2 rounded-xl border border-bad/40 bg-bad/15 px-3.5 py-2.5 text-sm text-[#ffb3ae]"><CircleAlert className="size-4 shrink-0" />{children}</p>
  : null

export const Field = ({ label, children }) => (
  <label className="block"><span className="mb-1.5 block text-sm font-medium text-slate-300">{label}</span>{children}</label>
)

export function ProgressBar({ dse }) {
  return (
    <div className="h-2 overflow-hidden rounded-full bg-white/10" role="progressbar" aria-valuenow={dse.days_done} aria-valuemin={0} aria-valuemax={TOTAL_DAYS} aria-label="Training progress">
      <div className={`h-full rounded-full transition-all ${dse.status === 'completed' ? 'bg-good' : 'bg-accent'}`} style={{ width: `${(dse.days_done / TOTAL_DAYS) * 100}%` }} />
    </div>
  )
}

export function Modal({ title, onClose, children, wide }) {
  const ref = useRef(null)
  useEffect(() => { ref.current.showModal() }, [])
  return (
    <dialog ref={ref} onClose={onClose} aria-label={title}
      className={`m-auto max-h-[92dvh] w-[calc(100%-1.5rem)] flex-col overflow-hidden rounded-3xl border border-white/12 bg-[#131929]/95 text-slate-100 shadow-2xl backdrop-blur-2xl open:flex ${wide ? 'max-w-5xl' : 'max-w-xl'}`}>
      <div className="flex items-center justify-between gap-3 border-b border-white/10 px-5 py-3.5">
        <h2 className="text-lg font-semibold">{title}</h2>
        <button className="rounded-full bg-white/10 p-2 hover:bg-white/20" onClick={() => ref.current.close()} aria-label="Close"><X className="size-4" /></button>
      </div>
      <div className="overflow-y-auto p-5">{children}</div>
    </dialog>
  )
}

export function Tabs({ tabs, value, onChange }) {
  return (
    <div className="flex gap-1.5 overflow-x-auto p-1" role="tablist">
      {tabs.map(({ id, label, glow }) => (
        <button key={id} role="tab" aria-selected={value === id} onClick={() => onChange(id)}
          className={`btn shrink-0 border ${value === id ? 'border-white/25 bg-white/20' : 'border-white/10 bg-white/5 text-slate-300 hover:bg-white/10'} ${glow ? 'glow border-bad! text-white!' : ''}`}>
          {label}
        </button>
      ))}
    </div>
  )
}
