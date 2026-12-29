import { BRANDS } from '../data/syllabus.js'
import { syllabus, t } from '../lib/i18n.js'
import { Modal } from './ui.jsx'

export const BrandTable = () => (
  <table className="w-full text-left text-sm">
    <thead className="text-sm text-muted"><tr><th className="py-1.5 pr-3 font-medium">{t('Category')}</th><th className="pr-3 font-medium">{t('Brands')}</th><th className="text-right font-medium">{t('Margin')}</th></tr></thead>
    <tbody>{BRANDS.map(([category, brands, margin]) => (
      <tr key={category} className="border-t border-line"><td className="py-1.5 pr-3">{category}</td><td className="pr-3">{brands}</td><td className="text-right font-semibold tabular-nums">{margin}</td></tr>
    ))}</tbody>
  </table>
)

export default function SyllabusModal({ onClose }) {
  return (
    <Modal title="12-Day P&G OJT Syllabus" onClose={onClose} wide>
      <div className="grid items-start gap-x-8 gap-y-3 md:grid-cols-2">
        {syllabus().map((day, i) => (
          <details key={i} open={i === 0} className="border-t-2 border-brand pt-2.5 pb-3">
            <summary className="text-[1.05rem] font-semibold"><span className="num text-brand">{t(`Day ${i + 1}`)}</span> {day.title}</summary>
            <ol className="mt-3 space-y-2.5 text-sm">
              {day.items.map(([topic, detail]) => <li key={topic}><p className="font-semibold">{topic}</p>{detail && <p className="whitespace-pre-line text-muted">{detail}</p>}</li>)}
            </ol>
            {i === 0 && <div className="mt-3"><BrandTable /></div>}
          </details>
        ))}
      </div>
    </Modal>
  )
}
