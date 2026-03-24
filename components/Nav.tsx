import Link from 'next/link'
import { createServerSupabaseClient } from '@/lib/supabase-server'
import SignOutButton from './SignOutButton'

export default async function Nav() {
  const supabase = await createServerSupabaseClient()
  const { data: { user } } = await supabase.auth.getUser()

  let balance: number | null = null
  if (user) {
    const { data } = await supabase.from('users').select('points_balance').eq('id', user.id).single()
    balance = data?.points_balance ?? null
  }

  return (
    <nav className="sticky top-0 z-30 bg-slate-900/95 backdrop-blur border-b border-slate-800">
      <div className="max-w-4xl mx-auto px-4 h-14 flex items-center justify-between gap-4">
        <Link href="/" className="text-white font-bold text-xl hover:text-indigo-300 transition-colors">
          Forecast
        </Link>

        <div className="flex items-center gap-5 text-sm">
          <Link href="/" className="text-slate-300 hover:text-white transition-colors">
            Home
          </Link>
          <Link href="/leaderboard" className="text-slate-300 hover:text-white transition-colors">
            Leaderboard
          </Link>

          {user && (
            <>
              {balance != null && (
                <span className="bg-slate-800 border border-slate-700 text-white px-3 py-1 rounded-full text-sm font-semibold">
                  {balance.toLocaleString()} pts
                </span>
              )}
              <SignOutButton />
            </>
          )}
        </div>
      </div>
    </nav>
  )
}
