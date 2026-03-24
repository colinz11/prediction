import { createServerSupabaseClient } from '@/lib/supabase-server'
import { getPrice } from '@/lib/amm'
import { notFound } from 'next/navigation'
import MarketDetailClient from './MarketDetailClient'

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const supabase = await createServerSupabaseClient()
  const { data: market } = await supabase.from('markets').select('title, yes_shares, no_shares').eq('id', id).single()
  if (!market) return { title: 'Market not found' }

  const price = Math.round(getPrice(Number(market.yes_shares), Number(market.no_shares)) * 100)
  return {
    title: `${market.title} · ${price}% YES | Forecast`,
    openGraph: {
      title: `${market.title} — ${price}% YES`,
      description: `Trade on this prediction on Forecast`,
    },
  }
}

export default async function MarketPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const supabase = await createServerSupabaseClient()

  const [{ data: market }, { data: { user } }] = await Promise.all([
    supabase.from('markets').select('*, users(display_name)').eq('id', id).single(),
    supabase.auth.getUser(),
  ])

  if (!market) notFound()

  const [{ data: transactions }, { data: position }, { data: userProfile }] = await Promise.all([
    supabase
      .from('transactions')
      .select('price_at_trade, created_at, side, points_spent')
      .eq('market_id', id)
      .neq('side', 'PAYOUT')
      .order('created_at', { ascending: true }),
    user
      ? supabase.from('positions').select('*').eq('market_id', id).eq('user_id', user.id).maybeSingle()
      : Promise.resolve({ data: null }),
    user
      ? supabase.from('users').select('points_balance').eq('id', user.id).single()
      : Promise.resolve({ data: null }),
  ])

  // Count distinct traders
  const { count: traderCount } = await supabase
    .from('transactions')
    .select('user_id', { count: 'exact', head: true })
    .eq('market_id', id)

  const totalVolume = (transactions ?? []).reduce((sum, t) => sum + Math.abs(t.points_spent), 0)

  const chartData = (transactions ?? []).map((t) => ({
    time: new Date(t.created_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
    price: Math.round(Number(t.price_at_trade) * 100),
  }))

  return (
    <MarketDetailClient
      market={market}
      user={user}
      userProfile={userProfile}
      position={position}
      chartData={chartData}
      totalVolume={totalVolume}
      traderCount={traderCount ?? 0}
    />
  )
}
