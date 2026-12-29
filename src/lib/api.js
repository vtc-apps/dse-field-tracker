import { createClient } from '@supabase/supabase-js'
import { demoRpc } from './demo.js'

const url = import.meta.env.VITE_SUPABASE_URL
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY

export const isDemo = !url || !key
const client = isDemo ? null : createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } })

export async function rpc(name, args = {}) {
  if (isDemo) return demoRpc[name](args)
  const { data, error } = await client.rpc(name, args)
  if (!error) return data
  // P0001 is a message our database functions raise for the person to read.
  throw new Error(error.code === 'P0001' ? error.message : 'Could not reach the server. Check your internet and try again.')
}

// Calls back when anyone changes a DSE or a log. Polling covers a dropped
// socket, and returning to the tab refreshes at once.
export function onChange(callback) {
  let timer
  const soon = () => { clearTimeout(timer); timer = setTimeout(callback, 300) }
  const visible = () => { if (!document.hidden) soon() }
  const poll = setInterval(visible, 30000)
  document.addEventListener('visibilitychange', visible)
  window.addEventListener('storage', soon) // demo mode, other tabs
  const channel = client?.channel('ojt-changes').on('broadcast', { event: 'changed' }, soon).subscribe()
  return () => {
    clearTimeout(timer)
    clearInterval(poll)
    document.removeEventListener('visibilitychange', visible)
    window.removeEventListener('storage', soon)
    if (channel) client.removeChannel(channel)
  }
}
