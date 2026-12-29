import { useCallback, useEffect, useState } from 'react'
import logo from './assets/vtc-logo.webp'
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
        <p className="bg-warn-bg px-4 py-1.5 text-center text-sm font-semibold">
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
    <>
      <header className="sticky top-0 z-20 border-b-[3px] border-bright bg-white">
        <div className="mx-auto flex max-w-[120rem] items-center gap-4 px-4 py-2.5 sm:px-6">
          <img src={logo} alt="VTC" width="540" height="180" className="h-8 w-auto sm:h-9" />
          <div className="min-w-0 flex-1 sm:flex sm:items-baseline sm:gap-4">
            <h1 className="sr-only truncate text-xl leading-tight font-bold sm:not-sr-only">DSE Field Tracker</h1>
            <p className="text-sm leading-tight font-semibold sm:truncate sm:font-normal sm:text-muted">{session.name}{session.branch && `, ${session.branch}`}</p>
          </div>
          <button className="py-1.5 font-semibold underline-offset-4 hover:underline" onClick={() => setShowSyllabus(true)} aria-label="View full 12-day syllabus">
            <span className="hidden sm:inline">View Full 12-Day Syllabus</span><span className="sm:hidden">Syllabus</span>
          </button>
          <button className="py-1.5 font-semibold underline-offset-4 hover:underline" onClick={logout}>Log out</button>
        </div>
      </header>

      <main className="mx-auto max-w-[120rem] space-y-4 px-4 pt-4 pb-12 sm:px-6">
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
    </>
  )
}
