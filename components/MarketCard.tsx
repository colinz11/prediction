'use client'

import Link from 'next/link'
import { getPrice } from '@/lib/amm'

type Market = {
  id: string
  title: string
  description: string | null
  end_date: string
  resolved: boolean
  outcome: boolean | null
  yes_shares: number
  no_shares: number
  liquidity_constant: number
  users?: { display_name: string } | null
  _volume?: number
  _traderCount?: number
}

function timeRemaining(endDate: string): string {
  const diff = new Date(endDate).getTime() - Date.now()
  if (diff <= 0) return 'Ended'
  const days = Math.floor(diff / 86400000)
  const hours = Math.floor((diff % 86400000) / 3600000)
  if (days > 0) return `${days}d left`
  return `${hours}h left`
}

function copyUrl(id: string) {
  navigator.clipboard.writeText(`${location.origin}/markets/${id}`)
    .then(() => alert('URL copied!'))
    .catch(() => {})
}

export default function MarketCard({ market, userPnl }: { market: Market; userPnl?: number }) {
  const price = Math.round(getPrice(Number(market.yes_shares), Number(market.no_shares)) * 100)

  return (
    <div className="bg-slate-800 border border-slate-700 rounded-xl p-5 hover:border-slate-500 transition-colors">
      <div className="flex items-start justify-between gap-3">
        <Link href={`/markets/${market.id}`} className="flex-1 group">
          <h3 className="text-white font-semibold group-hover:text-indigo-300 transition-colors line-clamp-2">
            {market.title}
          </h3>
        </Link>
        <button
          onClick={() => copyUrl(market.id)}
          title="Copy link"
          className="text-slate-500 hover:text-slate-300 shrink-0 text-lg"
        >
          ↗
        </button>
      </div>

      <div className="flex items-center justify-between mt-4">
        <div>
          {market.resolved ? (
            <span className={`text-2xl font-black ${market.outcome ? 'text-green-400' : 'text-red-400'}`}>
              {market.outcome ? 'YES' : 'NO'}
            </span>
          ) : (
            <span className="text-3xl font-black text-white">{price}%</span>
          )}
          <span className="text-slate-400 text-sm ml-2">
            {market.resolved ? 'resolved' : 'YES'}
          </span>
        </div>

        <div className="text-right text-sm text-slate-500 space-y-0.5">
          {!market.resolved && <div>{timeRemaining(market.end_date)}</div>}
          {market._volume != null && <div>{market._volume} pts vol</div>}
          {market._traderCount != null && <div>{market._traderCount} traders</div>}
        </div>
      </div>

      {userPnl != null && (
        <div className={`mt-3 text-sm font-medium ${userPnl >= 0 ? 'text-green-400' : 'text-red-400'}`}>
          Your P&L: {userPnl >= 0 ? '+' : ''}{userPnl} pts
        </div>
      )}

      <div className="flex items-center justify-between mt-3">
        <span className="text-slate-500 text-xs">by {market.users?.display_name ?? 'unknown'}</span>
        <Link
          href={`/markets/${market.id}`}
          className="text-indigo-400 hover:text-indigo-300 text-sm font-medium transition-colors"
        >
          Trade →
        </Link>
      </div>
    </div>
  )
}
