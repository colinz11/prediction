import { createServerSupabaseClient } from '@/lib/supabase-server'

export const revalidate = 60

export default async function LeaderboardPage() {
  const supabase = await createServerSupabaseClient()

  const { data: { user } } = await supabase.auth.getUser()

  const { data: users } = await supabase
    .from('users')
    .select('id, display_name, points_balance')
    .order('points_balance', { ascending: false })
    .limit(50)

  // Fetch transactions for stats
  const { data: transactions } = await supabase
    .from('transactions')
    .select('user_id, market_id, points_spent, side, price_at_trade')
    .neq('side', 'PAYOUT')

  // Fetch resolved markets for win-rate calc
  const { data: resolvedMarkets } = await supabase
    .from('markets')
    .select('id, outcome')
    .eq('resolved', true)

  const resolvedMap: Record<string, boolean | null> = {}
  for (const m of resolvedMarkets ?? []) {
    resolvedMap[m.id] = m.outcome
  }

  // Per-user stats
  type UserStats = {
    marketsTraded: Set<string>
    resolvedTrades: { marketId: string; netPoints: number }[]
    calibrationSum: number
    calibrationCount: number
  }

  const statsMap: Record<string, UserStats> = {}

  for (const tx of transactions ?? []) {
    if (!statsMap[tx.user_id]) {
      statsMap[tx.user_id] = {
        marketsTraded: new Set(),
        resolvedTrades: [],
        calibrationSum: 0,
        calibrationCount: 0,
      }
    }
    const s = statsMap[tx.user_id]
    s.marketsTraded.add(tx.market_id)

    if (resolvedMap[tx.market_id] !== undefined) {
      const outcome = resolvedMap[tx.market_id]
      const predictedProb = tx.side === 'YES' ? Number(tx.price_at_trade) : 1 - Number(tx.price_at_trade)
      const actualOutcome = tx.side === 'YES' ? (outcome ? 1 : 0) : (outcome ? 0 : 1)
      s.calibrationSum += Math.abs(predictedProb - actualOutcome)
      s.calibrationCount++
    }
  }

  // Win rate: fetch payouts
  const { data: payouts } = await supabase
    .from('transactions')
    .select('user_id, market_id, points_spent')
    .eq('side', 'PAYOUT')

  const payoutByUserMarket: Record<string, number> = {}
  for (const p of payouts ?? []) {
    const key = `${p.user_id}:${p.market_id}`
    payoutByUserMarket[key] = (payoutByUserMarket[key] ?? 0) - p.points_spent
  }

  const { data: allPositions } = await supabase
    .from('positions')
    .select('user_id, market_id')

  const winRateMap: Record<string, { wins: number; total: number }> = {}
  for (const pos of allPositions ?? []) {
    if (resolvedMap[pos.market_id] === undefined) continue
    const key = `${pos.user_id}:${pos.market_id}`
    const pnl = payoutByUserMarket[key] ?? 0
    if (!winRateMap[pos.user_id]) winRateMap[pos.user_id] = { wins: 0, total: 0 }
    winRateMap[pos.user_id].total++
    if (pnl > 0) winRateMap[pos.user_id].wins++
  }

  return (
    <div className="max-w-3xl mx-auto px-4 py-8">
      <h1 className="text-2xl font-bold text-white mb-8">Leaderboard</h1>

      <div className="bg-slate-800 border border-slate-700 rounded-xl overflow-hidden">
        <div className="grid grid-cols-12 gap-2 px-4 py-3 text-slate-400 text-xs font-medium border-b border-slate-700">
          <div className="col-span-1">#</div>
          <div className="col-span-4">Player</div>
          <div className="col-span-2 text-right">Points</div>
          <div className="col-span-2 text-right">Markets</div>
          <div className="col-span-2 text-right">Win rate</div>
          <div className="col-span-1 text-right">Score</div>
        </div>

        {(users ?? []).map((u, i) => {
          const stats = statsMap[u.id]
          const wr = winRateMap[u.id]
          const marketsTraded = stats?.marketsTraded.size ?? 0
          const winRate = wr && wr.total > 0 ? Math.round((wr.wins / wr.total) * 100) : null
          const calibration = stats && stats.calibrationCount > 0
            ? (stats.calibrationSum / stats.calibrationCount).toFixed(2)
            : '—'
          const isCurrentUser = user?.id === u.id

          return (
            <div
              key={u.id}
              className={`grid grid-cols-12 gap-2 px-4 py-3.5 text-sm border-b border-slate-700/50 last:border-0 ${
                isCurrentUser ? 'bg-indigo-900/30 border-indigo-700/50' : 'hover:bg-slate-700/30'
              }`}
            >
              <div className="col-span-1 text-slate-500 font-medium">
                {i === 0 ? '🥇' : i === 1 ? '🥈' : i === 2 ? '🥉' : `#${i + 1}`}
              </div>
              <div className="col-span-4 text-white font-medium truncate">
                {u.display_name}
                {isCurrentUser && <span className="text-indigo-400 text-xs ml-2">(you)</span>}
              </div>
              <div className="col-span-2 text-right text-white font-semibold">
                {u.points_balance.toLocaleString()}
              </div>
              <div className="col-span-2 text-right text-slate-300">{marketsTraded}</div>
              <div className="col-span-2 text-right text-slate-300">
                {winRate != null ? `${winRate}%` : '—'}
              </div>
              <div className="col-span-1 text-right text-slate-400 text-xs">{calibration}</div>
            </div>
          )
        })}

        {!users?.length && (
          <div className="px-4 py-8 text-center text-slate-400">No users yet</div>
        )}
      </div>

      <p className="text-slate-500 text-xs mt-4 text-center">
        Score = avg |predicted − actual| across trades (lower is better)
      </p>
    </div>
  )
}
