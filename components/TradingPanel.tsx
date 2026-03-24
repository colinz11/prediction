'use client'

import { useState } from 'react'
import { getCost, getPrice, getSharesForPoints, getPriceImpact } from '@/lib/amm'
import { executeTrade } from '@/app/actions/trade'
import { toast } from 'sonner'

type Props = {
  marketId: string
  userId: string
  yesShares: number
  noShares: number
  userBalance: number
  onTradeComplete: () => void
}

export default function TradingPanel({ marketId, userId, yesShares, noShares, userBalance, onTradeComplete }: Props) {
  const [side, setSide] = useState<'YES' | 'NO'>('YES')
  const [points, setPoints] = useState('')
  const [loading, setLoading] = useState(false)

  const pointsNum = Number(points)
  const validPoints = pointsNum > 0 && pointsNum <= Math.min(500, userBalance)

  const sharesPreview = validPoints
    ? getSharesForPoints(yesShares, noShares, pointsNum, side)
    : 0

  const { priceAfter } = validPoints
    ? getPriceImpact(yesShares, noShares, sharesPreview, side)
    : { priceAfter: getPrice(yesShares, noShares) }

  async function handleTrade() {
    if (!validPoints) return
    setLoading(true)
    try {
      const result = await executeTrade({ marketId, side, pointsToSpend: pointsNum, userId })
      if (result.success) {
        toast.success(`Bought ${result.sharesReceived?.toFixed(2)} ${side} shares! New price: ${Math.round((result.newPrice ?? 0) * 100)}%`)
        setPoints('')
        onTradeComplete()
      } else {
        toast.error(result.error ?? 'Trade failed')
      }
    } catch {
      toast.error('An unexpected error occurred')
    }
    setLoading(false)
  }

  const currentPrice = Math.round(getPrice(yesShares, noShares) * 100)

  return (
    <div className="bg-slate-800 border border-slate-700 rounded-xl p-5 space-y-4">
      <h3 className="text-white font-semibold text-lg">Trade</h3>

      {/* Side buttons */}
      <div className="grid grid-cols-2 gap-2">
        <button
          onClick={() => setSide('YES')}
          className={`py-3 rounded-lg font-semibold text-sm transition-colors ${
            side === 'YES'
              ? 'bg-green-600 text-white'
              : 'bg-slate-700 text-slate-300 hover:bg-slate-600'
          }`}
        >
          BUY YES · {currentPrice}¢
        </button>
        <button
          onClick={() => setSide('NO')}
          className={`py-3 rounded-lg font-semibold text-sm transition-colors ${
            side === 'NO'
              ? 'bg-red-600 text-white'
              : 'bg-slate-700 text-slate-300 hover:bg-slate-600'
          }`}
        >
          BUY NO · {100 - currentPrice}¢
        </button>
      </div>

      {/* Points input */}
      <div>
        <label className="block text-slate-400 text-sm mb-2">Points to spend (max 500)</label>
        <div className="flex gap-2">
          <input
            type="number"
            min={1}
            max={Math.min(500, userBalance)}
            value={points}
            onChange={(e) => setPoints(e.target.value)}
            placeholder="e.g. 50"
            className="flex-1 bg-slate-700 border border-slate-600 text-white rounded-lg px-4 py-2.5 focus:outline-none focus:ring-2 focus:ring-indigo-500 placeholder-slate-500"
          />
          <button
            onClick={() => setPoints(String(Math.min(500, userBalance)))}
            className="bg-slate-700 hover:bg-slate-600 text-slate-300 text-sm px-3 rounded-lg"
          >
            Max
          </button>
        </div>
        <p className="text-slate-500 text-xs mt-1">Balance: {userBalance} pts</p>
      </div>

      {/* Preview */}
      {validPoints && (
        <div className="bg-slate-700/50 rounded-lg p-3 text-sm space-y-1">
          <div className="flex justify-between text-slate-300">
            <span>Shares received</span>
            <span className="text-white font-medium">{sharesPreview.toFixed(2)}</span>
          </div>
          <div className="flex justify-between text-slate-300">
            <span>New price after trade</span>
            <span className="text-white font-medium">{Math.round(priceAfter * 100)}% YES</span>
          </div>
          <div className="flex justify-between text-slate-300">
            <span>Cost</span>
            <span className="text-white font-medium">{pointsNum} pts</span>
          </div>
        </div>
      )}

      <button
        onClick={handleTrade}
        disabled={!validPoints || loading}
        className={`w-full py-3 rounded-lg font-semibold transition-colors disabled:opacity-40 ${
          side === 'YES'
            ? 'bg-green-600 hover:bg-green-700 text-white'
            : 'bg-red-600 hover:bg-red-700 text-white'
        }`}
      >
        {loading ? 'Processing...' : `Confirm Buy ${side}`}
      </button>
    </div>
  )
}
