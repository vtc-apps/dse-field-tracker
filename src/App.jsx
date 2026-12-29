import { useCallback, useEffect, useState } from 'react'
import { BookOpen, LogOut, Truck } from 'lucide-react'
import { isDemo, onChange, rpc } from './lib/api.js'
import { ErrorNote, Loading } from './components/ui.jsx'
import Login from './components/Login.jsx'
import AdminDashboard from './components/AdminDashboard.jsx'
import StlDashboard from './components/StlDashboard.jsx'
import SyllabusModal from './components/SyllabusModal.jsx'
import Tracker from './components/Tracker.jsx'

const SESSION = 'dse-session'
const saved = () => { try { return JSON.parse(localStorage.getItem(SESSION)) } catch { return null } }

export default function App() {
  const [session, setSession] = useState(saved)
  const [notice, setNotice] = useState('')

  const signIn = (s) => { localStorage.setItem(SESSION, JSON.stringify(s)); setNotice(''); setSession(s) }
  const signOut = useCallback((message = '') => { localStorage.removeItem(SESSION); setNotice(message); setSession(null) }, [])

  return (
    <>
      {isDemo && (
        <p className="bg-warn px-4 py-1.5 text-center text-sm font-semibold text-black">
          Demo mode: Supabase keys are missing, so data stays in this browser. Log in as admin / demo, or Demo STL One / demo1.
        </p>
      )}
      {session
        ? <Workspace key={session.token} session={session} onSignOut={signOut} />
        : <Login notice={notice} onSignIn={signIn} />}
    </>
  )
}

function Workspace({ session, onSignOut }) {
  const [data, setData] = useState(null)
  const [error, setError] = useState('')
  const [openId, setOpenId] = useState(null)
  const [showSyllabus, setShowSyllabus] = useState(false)

  // Every authenticated call goes through here, so an expired login always
  // returns the person to the login screen.
  const call = useCallback(async (name, args = {}) => {
    try {
      return await rpc(name, { p_token: session.token, ...args })
    } catch (e) {
      if (e.message === 'SESSION_EXPIRED') onSignOut('Your login expired. Please log in again.')
      throw e
    }
  }, [session.token, onSignOut])

  const refresh = useCallback(async () => {
    try {
      setData(await call('get_dashboard'))
      setError('')
    } catch (e) { setError(e.message) }
  }, [call])

  useEffect(() => { refresh(); return onChange(refresh) }, [refresh])
  useEffect(() => { window.scrollTo(0, 0) }, [openId])

  const isAdmin = session.role === 'admin'
  const openDse = data?.dses.find((d) => d.id === openId)

  const markSeen = async (dse) => {
    try { await call('mark_seen', { p_dse_id: dse.id }); await refresh() } catch (e) { setError(e.message) }
  }
  const open = (dse) => {
    setOpenId(dse.id)
    if (!isAdmin && dse.is_new) markSeen(dse)
  }
  const logout = () => { call('app_logout').catch(() => {}); onSignOut() }

  return (
    <div className="mx-auto max-w-[120rem] px-3 pb-10 sm:px-6">
      <header className="glass sticky top-2 z-20 my-2 flex items-center gap-3 px-3 py-2.5 sm:px-4">
        <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-[#0071e3]"><Truck className="size-5" /></span>
        <div className="min-w-0 flex-1">
          <h1 className="truncate font-semibold leading-tight">DSE Field Tracker</h1>
          <p className="truncate text-xs text-muted">{session.name}{session.branch && `, ${session.branch}`}</p>
        </div>
        <button className="btn-quiet px-3" onClick={() => setShowSyllabus(true)} aria-label="View full 12-day syllabus">
          <BookOpen className="size-4" /><span className="hidden sm:inline">View Full 12-Day Syllabus</span><span className="sm:hidden">Syllabus</span>
        </button>
        <button className="btn-quiet px-3" onClick={logout} aria-label="Log out"><LogOut className="size-4" /></button>
      </header>

      <main className="mt-4 space-y-4">
        <ErrorNote>{error}</ErrorNote>
        {!data ? !error && <Loading />
          : <>
              {openDse && <Tracker key={openDse.id} dse={openDse} stls={data.stls} sections={[...new Set(data.dses.map((d) => d.section))]} isAdmin={isAdmin} call={call} refresh={refresh} onBack={() => setOpenId(null)} />}
              {/* Stays mounted behind the tracker, so Back keeps the tab and filters. */}
              <div hidden={!!openDse} className="space-y-4">
                {isAdmin
                  ? <AdminDashboard data={data} call={call} refresh={refresh} onOpen={open} />
                  : <StlDashboard dses={data.dses} onOpen={open} onSeen={markSeen} />}
              </div>
            </>}
      </main>
      {showSyllabus && <SyllabusModal onClose={() => setShowSyllabus(false)} />}
    </div>
  )
}
