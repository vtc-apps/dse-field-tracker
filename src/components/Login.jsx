import { useEffect, useRef, useState } from 'react'
import { ChevronDown, Eye, EyeOff, LoaderCircle, Truck } from 'lucide-react'
import { onChange, rpc } from '../lib/api.js'
import { ErrorNote, Field } from './ui.jsx'

const NewBadge = ({ count }) => count > 0 && (
  <span className="inline-flex shrink-0 items-center gap-1.5 text-xs font-bold text-bad">
    <span className="size-2 rounded-full bg-bad" />({count} NEW)
  </span>
)

export default function Login({ notice, onSignIn }) {
  const [stls, setStls] = useState([])
  const [name, setName] = useState('')
  const [stlId, setStlId] = useState(null)
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(0)
  const [password, setPassword] = useState('')
  const [show, setShow] = useState(false)
  const [error, setError] = useState(notice)
  const [listError, setListError] = useState('')
  const [busy, setBusy] = useState(false)
  const passwordRef = useRef(null)
  const listRef = useRef(null)

  useEffect(() => {
    const load = () => rpc('login_directory').then((d) => { setStls(d); setListError('') }, (e) => setListError(e.message))
    load()
    return onChange(load)
  }, [])

  const typed = name.trim().toLowerCase()
  const isAdmin = typed === 'admin'
  const matches = stlId ? stls : stls.filter((s) => `${s.name} ${s.branch}`.toLowerCase().includes(typed))
  const chosen = stls.find((s) => s.id === stlId)

  const pick = (stl) => { setName(stl.name); setStlId(stl.id); setOpen(false); setError(''); passwordRef.current.focus() }

  const onKeyDown = (e) => {
    if (e.key === 'Escape') setOpen(false)
    if ((e.key === 'ArrowDown' || e.key === 'ArrowUp') && matches.length) {
      e.preventDefault()
      setOpen(true)
      const next = (active + (e.key === 'ArrowDown' ? 1 : -1) + matches.length) % matches.length
      setActive(next)
      listRef.current?.children[next]?.scrollIntoView({ block: 'nearest' })
    }
    if (e.key === 'Enter' && open && !isAdmin && matches[active]) { e.preventDefault(); pick(matches[active]) }
  }

  const submit = async (e) => {
    e.preventDefault()
    const exact = stls.filter((s) => s.name.toLowerCase() === typed)
    const stl = chosen ?? (exact.length === 1 ? exact[0] : null)
    if (!isAdmin && !stl) return setError('Select your name from the list.')
    if (!password) return setError('Enter your password.')
    setBusy(true)
    setError('')
    try {
      const res = await rpc('app_login', { p_username: isAdmin ? 'admin' : null, p_stl_id: isAdmin ? null : stl.id, p_password: password })
      if (res.error) setError(res.error)
      else return onSignIn(res)
    } catch (err) { setError(err.message) }
    setBusy(false)
  }

  return (
    <main className="mx-auto flex min-h-[90dvh] max-w-md flex-col justify-center px-4 py-10">
      <div className="mb-6 text-center">
        <span className="mx-auto mb-4 grid size-16 place-items-center rounded-[1.25rem] bg-[#0071e3] shadow-lg shadow-accent/30"><Truck className="size-8" /></span>
        <h1 className="text-2xl font-bold tracking-tight">DSE Field Tracker</h1>
        <p className="mt-1 text-sm text-muted">VTC Tradewings, 12-Day On-Field OJT</p>
      </div>
      <form onSubmit={submit} className="glass space-y-4 p-5 sm:p-6" noValidate>
        <div className="relative" onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) setOpen(false) }}>
          <Field label="Name">
            <span className="relative block">
              <input className="field pr-10" role="combobox" aria-expanded={open} aria-controls="stl-list" autoComplete="off"
                aria-activedescendant={open && matches[active] ? `stl-${matches[active].id}` : undefined}
                placeholder="Select or type your name" value={name} onFocus={() => setOpen(true)} onClick={() => setOpen(true)} onKeyDown={onKeyDown}
                onChange={(e) => { setName(e.target.value); setStlId(null); setActive(0); setOpen(true); setError('') }} />
              <ChevronDown className="pointer-events-none absolute top-1/2 right-3 size-5 -translate-y-1/2 text-muted" />
            </span>
          </Field>
          {chosen?.new_count > 0 && <p className="mt-2"><NewBadge count={chosen.new_count} /></p>}
          {open && !isAdmin && (
            <ul ref={listRef} id="stl-list" role="listbox" tabIndex={-1} className="absolute top-full z-10 mt-1.5 max-h-72 w-full overflow-y-auto rounded-2xl border border-white/12 bg-[#171e30] p-1.5 shadow-2xl">
              {matches.map((s, i) => (
                <li key={s.id} id={`stl-${s.id}`} role="option" aria-selected={i === active} onMouseDown={(e) => { e.preventDefault(); pick(s) }}
                  className={`flex cursor-pointer items-center gap-2 rounded-xl px-3 py-2.5 hover:bg-white/10 ${i === active ? 'bg-white/10' : ''}`}>
                  <span className="min-w-0 flex-1 truncate">{s.name} <span className="text-sm text-muted">{s.branch}</span></span>
                  <NewBadge count={s.new_count} />
                </li>
              ))}
              {!matches.length && <li className="px-3 py-2.5 text-sm text-muted">{listError || (stls.length ? 'No name matches.' : 'Loading names')}</li>}
            </ul>
          )}
        </div>
        <Field label={isAdmin ? 'Password' : 'Password (your STL employee code)'}>
          <span className="relative block">
            <input ref={passwordRef} className="field pr-12" type={show ? 'text' : 'password'} autoComplete="current-password" autoCapitalize="none"
              aria-invalid={!!error} aria-describedby="login-error" value={password} onChange={(e) => { setPassword(e.target.value); setError('') }} />
            <button type="button" onClick={() => setShow(!show)} aria-label={show ? 'Hide password' : 'Show password'} className="absolute top-1/2 right-1.5 -translate-y-1/2 rounded-lg p-2 text-muted hover:text-white">
              {show ? <EyeOff className="size-5" /> : <Eye className="size-5" />}
            </button>
          </span>
        </Field>
        <div id="login-error"><ErrorNote>{error}</ErrorNote></div>
        <button className="btn-primary w-full py-3 text-base" disabled={busy}>{busy && <LoaderCircle className="size-4 animate-spin" />}Log in</button>
      </form>
    </main>
  )
}
