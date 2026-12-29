import { BRANDS, SYLLABUS } from '../data/syllabus.js'
import { Modal } from './ui.jsx'

export const BrandTable = () => (
  <table className="w-full text-left text-sm">
    <thead className="text-xs text-muted"><tr><th className="py-1.5 pr-3 font-medium">Category</th><th className="pr-3 font-medium">Brands</th><th className="text-right font-medium">Margin</th></tr></thead>
    <tbody>{BRANDS.map(([category, brands, margin]) => (
      <tr key={category} className="border-t border-white/8"><td className="py-1.5 pr-3">{category}</td><td className="pr-3 text-slate-300">{brands}</td><td className="text-right font-semibold tabular-nums">{margin}</td></tr>
    ))}</tbody>
  </table>
)

export default function SyllabusModal({ onClose }) {
  return (
    <Modal title="12-Day P&G OJT Syllabus" onClose={onClose} wide>
      <div className="grid items-start gap-3 md:grid-cols-2">
        {SYLLABUS.map((day, i) => (
          <details key={i} open={i === 0} className="rounded-2xl border border-white/10 bg-white/5 px-4 py-3">
            <summary className="font-semibold"><span className="text-[#5eb1ff]">Day {i + 1}</span> {day.title}</summary>
            <ol className="mt-3 space-y-2.5 text-sm">
              {day.items.map(([topic, detail]) => <li key={topic}><p className="font-medium">{topic}</p>{detail && <p className="text-muted">{detail}</p>}</li>)}
            </ol>
            {i === 0 && <div className="mt-3"><BrandTable /></div>}
          </details>
        ))}
      </div>
    </Modal>
  )
}
