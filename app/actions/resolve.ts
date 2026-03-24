'use server'

import { createServerSupabaseClient } from '@/lib/supabase-server'
import { getPayoutOnResolve, getPrice } from '@/lib/amm'

export type ResolveResult = {
  success: boolean
  usersRewarded?: number
  error?: string
}

export async function resolveMarket({
  marketId,
  outcome,
  creatorId,
}: {
  marketId: string
  outcome: boolean
  creatorId: string
}): Promise<ResolveResult> {
  const supabase = await createServerSupabaseClient()

  // 1. Verify caller is creator
  const { data: market, error: marketError } = await supabase
    .from('markets')
    .select('*')
    .eq('id', marketId)
    .single()

  if (marketError || !market) return { success: false, error: 'Market not found' }
  if (market.creator_id !== creatorId) return { success: false, error: 'Only the creator can resolve this market' }
  if (market.resolved) return { success: false, error: 'Market already resolved' }

  // 2. Mark resolved
  const finalPrice = getPrice(Number(market.yes_shares), Number(market.no_shares), market.liquidity_constant ?? 100)
  const { error: resolveError } = await supabase
    .from('markets')
    .update({ resolved: true, outcome })
    .eq('id', marketId)

  if (resolveError) return { success: false, error: 'Failed to resolve market' }

  // 3. Fetch all positions
  const { data: positions } = await supabase
    .from('positions')
    .select('*')
    .eq('market_id', marketId)

  if (!positions || positions.length === 0) return { success: true, usersRewarded: 0 }

  // 4. Pay out each user
  let rewarded = 0
  for (const pos of positions) {
    const payoutYes = getPayoutOnResolve(Number(pos.shares_yes), outcome, 'YES')
    const payoutNo = getPayoutOnResolve(Number(pos.shares_no), outcome, 'NO')
    const totalPayout = payoutYes + payoutNo

    if (totalPayout > 0) {
      // Fetch current balance
      const { data: user } = await supabase
        .from('users')
        .select('points_balance')
        .eq('id', pos.user_id)
        .single()

      if (user) {
        await supabase
          .from('users')
          .update({ points_balance: user.points_balance + Math.floor(totalPayout) })
          .eq('id', pos.user_id)

        await supabase.from('transactions').insert({
          user_id: pos.user_id,
          market_id: marketId,
          side: 'PAYOUT',
          shares: Number(pos.shares_yes) + Number(pos.shares_no),
          price_at_trade: finalPrice,
          points_spent: -Math.floor(totalPayout),
        })

        rewarded++
      }
    }
  }

  return { success: true, usersRewarded: rewarded }
}
