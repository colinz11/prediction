'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase'
import { getInitialShares, getPrice } from '@/lib/amm'

export default function NewMarketPage() {
  const router = useRouter()
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [endDate, setEndDate] = useState('')
  const [startingPrice, setStartingPrice] = useState(50)
  const [loading, setLoading] = useState(false)
  const [errors, setErrors] = useState<Record<string, string>>({})

  const impliedProbability = startingPrice
  const { yesShares, noShares } = getInitialShares(startingPrice / 100)
  const checkPrice = Math.round(getPrice(yesShares, noShares) * 100)

  function validate() {
    const e: Record<string, string> = {}
    if (!title.trim()) e.title = 'Title is required'
    if (!endDate) e.endDate = 'End date is required'
    else if (new Date(endDate) <= new Date()) e.endDate = 'End date must be in the future'
    return e
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    const errs = validate()
    if (Object.keys(errs).length) {
      setErrors(errs)
      return
    }
    setLoading(true)
    const supabase = createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) { router.push('/login'); return }

    const { yesShares, noShares } = getInitialShares(startingPrice / 100)

    const { data, error } = await supabase
      .from('markets')
      .insert({
        creator_id: user.id,
        title: title.trim(),
        description: description.trim() || null,
        end_date: new Date(endDate).toISOString(),
        yes_shares: yesShares,
        no_shares: noShares,
        liquidity_constant: 100,
      })
      .select('id')
      .single()

    if (error || !data) {
      setErrors({ form: error?.message ?? 'Failed to create market' })
      setLoading(false)
      return
    }
    router.push(`/markets/${data.id}`)
  }

  const tomorrow = new Date()
  tomorrow.setDate(tomorrow.getDate() + 1)
  const minDate = tomorrow.toISOString().split('T')[0]

  return (
    <div className="max-w-2xl mx-auto px-4 py-10">
      <h1 className="text-2xl font-bold text-white mb-8">Create a Market</h1>

      <form onSubmit={handleSubmit} className="space-y-6">
        {/* Title */}
        <div>
          <label className="block text-slate-300 text-sm font-medium mb-2">
            Question <span className="text-red-400">*</span>
          </label>
          <input
            type="text"
            value={title}
            onChange={(e) => { setTitle(e.target.value); setErrors((p) => ({ ...p, title: '' })) }}
            placeholder="Will Alex quit his job by June 1st?"
            className="w-full bg-slate-800 border border-slate-600 text-white rounded-lg px-4 py-3 focus:outline-none focus:ring-2 focus:ring-indigo-500 placeholder-slate-500"
          />
          {errors.title && <p className="text-red-400 text-sm mt-1">{errors.title}</p>}
        </div>

        {/* Description */}
        <div>
          <label className="block text-slate-300 text-sm font-medium mb-2">
            Description <span className="text-slate-500">(optional)</span>
          </label>
          <textarea
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Add any context or resolution criteria..."
            rows={3}
            className="w-full bg-slate-800 border border-slate-600 text-white rounded-lg px-4 py-3 focus:outline-none focus:ring-2 focus:ring-indigo-500 placeholder-slate-500 resize-none"
          />
        </div>

        {/* End Date */}
        <div>
          <label className="block text-slate-300 text-sm font-medium mb-2">
            End date <span className="text-red-400">*</span>
          </label>
          <input
            type="date"
            value={endDate}
            min={minDate}
            onChange={(e) => { setEndDate(e.target.value); setErrors((p) => ({ ...p, endDate: '' })) }}
            className="bg-slate-800 border border-slate-600 text-white rounded-lg px-4 py-3 focus:outline-none focus:ring-2 focus:ring-indigo-500 [color-scheme:dark]"
          />
          {errors.endDate && <p className="text-red-400 text-sm mt-1">{errors.endDate}</p>}
        </div>

        {/* Starting price slider */}
        <div>
          <label className="block text-slate-300 text-sm font-medium mb-2">
            Starting probability — {startingPrice}% YES
          </label>
          <input
            type="range"
            min={10}
            max={90}
            value={startingPrice}
            onChange={(e) => setStartingPrice(Number(e.target.value))}
            className="w-full accent-indigo-500"
          />
          <div className="flex justify-between text-slate-500 text-xs mt-1">
            <span>10% (unlikely)</span>
            <span>50% (coin flip)</span>
            <span>90% (likely)</span>
          </div>
        </div>

        {/* Live preview */}
        <div className="bg-slate-800 border border-slate-700 rounded-xl p-4">
          <p className="text-slate-400 text-sm mb-1">Preview</p>
          <p className="text-white font-semibold text-lg">
            Currently implies a{' '}
            <span className="text-indigo-400">{checkPrice}% chance</span> of YES
          </p>
          <p className="text-slate-500 text-sm mt-1">
            Initial shares: {yesShares.toFixed(1)} YES / {noShares.toFixed(1)} NO
          </p>
        </div>

        {errors.form && (
          <p className="text-red-400 text-sm">{errors.form}</p>
        )}

        <div className="flex gap-3">
          <button
            type="button"
            onClick={() => router.back()}
            className="flex-1 bg-slate-700 hover:bg-slate-600 text-white font-semibold py-3 rounded-lg transition-colors"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={loading}
            className="flex-1 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white font-semibold py-3 rounded-lg transition-colors"
          >
            {loading ? 'Creating...' : 'Create Market'}
          </button>
        </div>
      </form>
    </div>
  )
}
