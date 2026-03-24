import { createServerSupabaseClient } from '@/lib/supabase-server'
import Link from 'next/link'
import MarketCard from '@/components/MarketCard'

export const revalidate = 30

export default async function HomePage() {
  const supabase = await createServerSupabaseClient()

  const { data: { user } } = await supabase.auth.getUser()

  // Active markets
  const { data: activeMarkets } = await supabase
    .from('markets')
    .select('*, users(display_name)')
    .eq('resolved', false)
    .gt('end_date', new Date().toISOString())
    .order('created_at', { ascending: false })
    .limit(20)

  // Resolved markets
  const { data: resolvedMarkets } = await supabase
    .from('markets')
    .select('*, users(display_name)')
    .eq('resolved', true)
    .order('created_at', { ascending: false })
    .limit(10)

  // Get volume per market
  const marketIds = [...(activeMarkets ?? []), ...(resolvedMarkets ?? [])].map((m) => m.id)
  const { data: volumeData } = marketIds.length
    ? await supabase
        .from('transactions')
        .select('market_id, points_spent')
        .in('market_id', marketIds)
        .neq('side', 'PAYOUT')
    : { data: [] }

  const volumeByMarket: Record<string, number> = {}
  for (const t of volumeData ?? []) {
    volumeByMarket[t.market_id] = (volumeByMarket[t.market_id] ?? 0) + Math.abs(t.points_spent)
  }

  // User P&L for resolved markets
  const userPnls: Record<string, number> = {}
  if (user) {
    const { data: userTx } = await supabase
      .from('transactions')
      .select('market_id, points_spent, side')
      .eq('user_id', user.id)
      .in('market_id', (resolvedMarkets ?? []).map((m) => m.id))

    for (const tx of userTx ?? []) {
      userPnls[tx.market_id] = (userPnls[tx.market_id] ?? 0) - tx.points_spent
    }
  }

  const enriched = (markets: any[]) =>
    markets.map((m) => ({
      ...m,
      _volume: volumeByMarket[m.id] ?? 0,
    }))

  return (
    <div className="max-w-4xl mx-auto px-4 py-8">
      {/* Active markets */}
      <div className="flex items-center justify-between mb-6">
        <h2 className="text-xl font-bold text-white">Active Markets</h2>
        <Link
          href="/markets/new"
          className="bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold px-4 py-2 rounded-lg transition-colors"
        >
          + Create Market
        </Link>
      </div>

      {!activeMarkets?.length ? (
        <div className="bg-slate-800 border border-slate-700 rounded-xl p-10 text-center text-slate-400">
          <p className="text-lg mb-2">No active markets yet</p>
          <Link href="/markets/new" className="text-indigo-400 hover:text-indigo-300">
            Create the first one →
          </Link>
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2">
          {enriched(activeMarkets).map((market) => (
            <MarketCard key={market.id} market={market} />
          ))}
        </div>
      )}

      {/* Resolved markets */}
      {resolvedMarkets && resolvedMarkets.length > 0 && (
        <div className="mt-12">
          <h2 className="text-xl font-bold text-white mb-6">Recently Resolved</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            {enriched(resolvedMarkets).map((market) => (
              <MarketCard
                key={market.id}
                market={market}
                userPnl={userPnls[market.id]}
              />
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
