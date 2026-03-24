'use client'

import { useState, useEffect, useCallback } from 'react'
import { useRouter } from 'next/navigation'
import dynamic from 'next/dynamic'
import { getPrice } from '@/lib/amm'
import { createClient } from '@/lib/supabase'
import { resolveMarket } from '@/app/actions/resolve'
import { toast } from 'sonner'

const TradingPanel = dynamic(() => import('@/components/TradingPanel'), { ssr: false })
const PriceChart = dynamic(() => import('@/components/PriceChart'), { ssr: false })

type Props = {
  market: any
  user: any
  userProfile: any
  position: any
  chartData: { time: string; price: number }[]
  totalVolume: number
  traderCount: number
}

function timeRemaining(endDate: string): string {
  const diff = new Date(endDate).getTime() - Date.now()
  if (diff <= 0) return 'Ended'
  const days = Math.floor(diff / 86400000)
  const hours = Math.floor((diff % 86400000) / 3600000)
  if (days > 0) return `${days}d ${hours}h remaining`
  const mins = Math.floor((diff % 3600000) / 60000)
  return `${hours}h ${mins}m remaining`
}

export default function MarketDetailClient({ market: initialMarket, user, userProfile, position: initialPosition, chartData, totalVolume, traderCount }: Props) {
  const router = useRouter()
  const [market, setMarket] = useState(initialMarket)
  const [position, setPosition] = useState(initialPosition)
  const [userBalance, setUserBalance] = useState(userProfile?.points_balance ?? 0)
  const [showResolveModal, setShowResolveModal] = useState(false)
  const [resolving, setResolving] = useState(false)

  const price = Math.round(getPrice(Number(market.yes_shares), Number(market.no_shares)) * 100)
  const isCreator = user?.id === market.creator_id
  const marketEnded = new Date(market.end_date) < new Date()
  const canResolve = isCreator && !market.resolved && marketEnded

  const refreshData = useCallback(async () => {
    router.refresh()
  }, [router])

  // Real-time subscription
  useEffect(() => {
    const supabase = createClient()
    const channel = supabase
      .channel(`market-${market.id}`)
      .on('postgres_changes', {
        event: 'UPDATE',
        schema: 'public',
        table: 'markets',
        filter: `id=eq.${market.id}`,
      }, (payload) => {
        setMarket((prev: any) => ({ ...prev, ...payload.new }))
      })
      .subscribe()

    return () => { supabase.removeChannel(channel) }
  }, [market.id])

  async function handleResolve(outcome: boolean) {
    if (!user) return
    setResolving(true)
    const result = await resolveMarket({ marketId: market.id, outcome, creatorId: user.id })
    if (result.success) {
      toast.success(`Market resolved as ${outcome ? 'YES' : 'NO'}! Paid out ${result.usersRewarded} users.`)
      setMarket((m: any) => ({ ...m, resolved: true, outcome }))
      setShowResolveModal(false)
      router.refresh()
    } else {
      toast.error(result.error ?? 'Resolution failed')
    }
    setResolving(false)
  }

  // P&L calculation
  const positionValue = position
    ? (market.resolved
        ? (market.outcome ? Number(position.shares_yes) : Number(position.shares_no))
        : (Number(position.shares_yes) * (price / 100) + Number(position.shares_no) * (1 - price / 100)))
    : 0

  return (
    <div className="max-w-4xl mx-auto px-4 py-8 space-y-6">
      {/* Header */}
      <div>
        <div className="flex items-start justify-between gap-4 flex-wrap">
          <h1 className="text-2xl font-bold text-white flex-1">{market.title}</h1>
          {market.resolved && (
            <span className={`px-3 py-1 rounded-full text-sm font-semibold ${market.outcome ? 'bg-green-900 text-green-300' : 'bg-red-900 text-red-300'}`}>
              Resolved {market.outcome ? 'YES' : 'NO'}
            </span>
          )}
        </div>
        {market.description && (
          <p className="text-slate-400 mt-2">{market.description}</p>
        )}
        <div className="flex gap-4 mt-3 text-sm text-slate-500 flex-wrap">
          <span>by {market.users?.display_name ?? 'unknown'}</span>
          <span>{timeRemaining(market.end_date)}</span>
          <span>{traderCount} traders</span>
          <span>{totalVolume} pts volume</span>
        </div>
      </div>

      {/* Current price */}
      <div className="bg-slate-800 border border-slate-700 rounded-xl p-6 text-center">
        <p className="text-slate-400 text-sm mb-1">Current probability</p>
        <p className="text-6xl font-black text-white">{price}%</p>
        <p className="text-slate-400 mt-1">chance of YES</p>
      </div>

      {/* Chart */}
      <div className="bg-slate-800 border border-slate-700 rounded-xl p-5">
        <h3 className="text-white font-semibold mb-4">Price history</h3>
        <PriceChart data={chartData} />
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Trading panel */}
        {!market.resolved && user && (
          <TradingPanel
            marketId={market.id}
            userId={user.id}
            yesShares={Number(market.yes_shares)}
            noShares={Number(market.no_shares)}
            userBalance={userBalance}
            onTradeComplete={refreshData}
          />
        )}

        {/* Position panel */}
        {position && (Number(position.shares_yes) > 0 || Number(position.shares_no) > 0) && (
          <div className="bg-slate-800 border border-slate-700 rounded-xl p-5 space-y-3">
            <h3 className="text-white font-semibold text-lg">Your position</h3>
            <div className="space-y-2 text-sm">
              <div className="flex justify-between text-slate-300">
                <span>YES shares</span>
                <span className="text-white font-medium">{Number(position.shares_yes).toFixed(2)}</span>
              </div>
              <div className="flex justify-between text-slate-300">
                <span>NO shares</span>
                <span className="text-white font-medium">{Number(position.shares_no).toFixed(2)}</span>
              </div>
              <div className="flex justify-between text-slate-300 border-t border-slate-700 pt-2">
                <span>Current value</span>
                <span className="text-white font-medium">{positionValue.toFixed(0)} pts</span>
              </div>
            </div>
          </div>
        )}

        {/* Resolve panel */}
        {canResolve && (
          <div className="bg-slate-800 border border-amber-700/50 rounded-xl p-5">
            <h3 className="text-amber-400 font-semibold mb-3">Resolve Market</h3>
            <p className="text-slate-400 text-sm mb-4">This market has ended. Choose the outcome:</p>
            <button
              onClick={() => setShowResolveModal(true)}
              className="w-full bg-amber-600 hover:bg-amber-700 text-white font-semibold py-2.5 rounded-lg transition-colors"
            >
              Resolve Market
            </button>
          </div>
        )}
      </div>

      {/* Resolve modal */}
      {showResolveModal && (
        <div className="fixed inset-0 bg-black/70 flex items-center justify-center z-50 px-4">
          <div className="bg-slate-800 border border-slate-700 rounded-2xl p-6 max-w-sm w-full">
            <h3 className="text-white font-bold text-lg mb-2">Resolve Market</h3>
            <p className="text-slate-400 text-sm mb-6">
              This will pay out all winning positions. This action cannot be undone.
            </p>
            <p className="text-slate-300 text-sm mb-4 font-medium">Did this happen?</p>
            <div className="grid grid-cols-2 gap-3 mb-4">
              <button
                onClick={() => handleResolve(true)}
                disabled={resolving}
                className="bg-green-600 hover:bg-green-700 disabled:opacity-50 text-white font-semibold py-3 rounded-lg"
              >
                YES
              </button>
              <button
                onClick={() => handleResolve(false)}
                disabled={resolving}
                className="bg-red-600 hover:bg-red-700 disabled:opacity-50 text-white font-semibold py-3 rounded-lg"
              >
                NO
              </button>
            </div>
            <button
              onClick={() => setShowResolveModal(false)}
              className="w-full text-slate-400 hover:text-white text-sm py-2"
            >
              Cancel
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
