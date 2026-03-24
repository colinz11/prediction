'use server'

import { createServerSupabaseClient } from '@/lib/supabase-server'
import { getCost, getPrice, getSharesForPoints } from '@/lib/amm'

export type TradeResult = {
  success: boolean
  newPrice?: number
  sharesReceived?: number
  error?: string
}

export async function executeTrade({
  marketId,
  side,
  pointsToSpend,
  userId,
}: {
  marketId: string
  side: 'YES' | 'NO'
  pointsToSpend: number
  userId: string
}): Promise<TradeResult> {
  const supabase = await createServerSupabaseClient()

  // 1. Fetch current market
  const { data: market, error: marketError } = await supabase
    .from('markets')
    .select('*')
    .eq('id', marketId)
    .single()

  if (marketError || !market) return { success: false, error: 'Market not found' }
  if (market.resolved) return { success: false, error: 'Market is already resolved' }
  if (new Date(market.end_date) < new Date()) return { success: false, error: 'Market has ended' }

  // 2. Fetch user balance
  const { data: user, error: userError } = await supabase
    .from('users')
    .select('points_balance')
    .eq('id', userId)
    .single()

  if (userError || !user) return { success: false, error: 'User not found' }
  if (user.points_balance < pointsToSpend) return { success: false, error: 'Insufficient points' }
  if (pointsToSpend <= 0) return { success: false, error: 'Must spend at least 1 point' }
  if (pointsToSpend > 500) return { success: false, error: 'Max 500 points per trade' }

  const b = market.liquidity_constant ?? 100
  const currentYes = Number(market.yes_shares)
  const currentNo = Number(market.no_shares)

  // 3. Calculate shares received
  const sharesReceived = getSharesForPoints(currentYes, currentNo, pointsToSpend, side, b)
  if (sharesReceived <= 0) return { success: false, error: 'Trade too small' }

  const actualCost = getCost(currentYes, currentNo, sharesReceived, side, b)
  const priceAtTrade = getPrice(currentYes, currentNo, b)

  const newYes = side === 'YES' ? currentYes + sharesReceived : currentYes
  const newNo = side === 'NO' ? currentNo + sharesReceived : currentNo
  const newPrice = getPrice(newYes, newNo, b)

  // 4. Update market shares
  const { error: marketUpdateError } = await supabase
    .from('markets')
    .update({
      yes_shares: newYes,
      no_shares: newNo,
    })
    .eq('id', marketId)

  if (marketUpdateError) return { success: false, error: 'Failed to update market' }

  // 5. Decrement user points
  const { error: userUpdateError } = await supabase
    .from('users')
    .update({ points_balance: user.points_balance - Math.ceil(actualCost) })
    .eq('id', userId)

  if (userUpdateError) {
    // Rollback market update
    await supabase.from('markets').update({ yes_shares: currentYes, no_shares: currentNo }).eq('id', marketId)
    return { success: false, error: 'Failed to update balance' }
  }

  // 6. Upsert position
  const { data: existingPos } = await supabase
    .from('positions')
    .select('*')
    .eq('user_id', userId)
    .eq('market_id', marketId)
    .maybeSingle()

  if (existingPos) {
    await supabase
      .from('positions')
      .update({
        shares_yes: side === 'YES' ? Number(existingPos.shares_yes) + sharesReceived : existingPos.shares_yes,
        shares_no: side === 'NO' ? Number(existingPos.shares_no) + sharesReceived : existingPos.shares_no,
      })
      .eq('id', existingPos.id)
  } else {
    await supabase.from('positions').insert({
      user_id: userId,
      market_id: marketId,
      shares_yes: side === 'YES' ? sharesReceived : 0,
      shares_no: side === 'NO' ? sharesReceived : 0,
    })
  }

  // 7. Insert transaction record
  await supabase.from('transactions').insert({
    user_id: userId,
    market_id: marketId,
    side,
    shares: sharesReceived,
    price_at_trade: priceAtTrade,
    points_spent: Math.ceil(actualCost),
  })

  return { success: true, newPrice, sharesReceived }
}
