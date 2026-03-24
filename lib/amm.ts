export type MarketShares = {
  yesShares: number
  noShares: number
}

const DEFAULT_B = 100

/**
 * LMSR cost function core:
 * C(q) = b * ln(exp(yes/b) + exp(no/b))
 */
function lmsrCost(yes: number, no: number, b: number): number {
  const maxVal = Math.max(yes / b, no / b)
  // Use log-sum-exp trick for numerical stability
  return b * (maxVal + Math.log(Math.exp(yes / b - maxVal) + Math.exp(no / b - maxVal)))
}

export function getLiquidity(b: number = DEFAULT_B): number {
  return b
}

/**
 * Current YES probability (0–1) given share counts.
 */
export function getPrice(yesShares: number, noShares: number, b: number = DEFAULT_B): number {
  const expYes = Math.exp(yesShares / b)
  const expNo = Math.exp(noShares / b)
  return expYes / (expYes + expNo)
}

/**
 * Points cost to buy `newShares` of `side`.
 */
export function getCost(
  currentYes: number,
  currentNo: number,
  newShares: number,
  side: 'YES' | 'NO',
  b: number = DEFAULT_B
): number {
  const oldCost = lmsrCost(currentYes, currentNo, b)
  const newYes = side === 'YES' ? currentYes + newShares : currentYes
  const newNo = side === 'NO' ? currentNo + newShares : currentNo
  const newCost = lmsrCost(newYes, newNo, b)
  return Math.max(0, newCost - oldCost)
}

/**
 * Points returned when selling `shares` of `side`.
 */
export function getSellReturn(
  currentYes: number,
  currentNo: number,
  shares: number,
  side: 'YES' | 'NO',
  b: number = DEFAULT_B
): number {
  const oldCost = lmsrCost(currentYes, currentNo, b)
  const newYes = side === 'YES' ? Math.max(0, currentYes - shares) : currentYes
  const newNo = side === 'NO' ? Math.max(0, currentNo - shares) : currentNo
  const newCost = lmsrCost(newYes, newNo, b)
  return Math.max(0, oldCost - newCost)
}

/**
 * Payout in points at resolution (1 point per winning share).
 */
export function getPayoutOnResolve(
  shares: number,
  outcome: boolean,
  side: 'YES' | 'NO'
): number {
  if (outcome && side === 'YES') return shares
  if (!outcome && side === 'NO') return shares
  return 0
}

/**
 * How much the price will move after buying `newShares` of `side`.
 * Returns { priceBefore, priceAfter, impact }
 */
export function getPriceImpact(
  currentYes: number,
  currentNo: number,
  newShares: number,
  side: 'YES' | 'NO',
  b: number = DEFAULT_B
): { priceBefore: number; priceAfter: number; impact: number } {
  const priceBefore = getPrice(currentYes, currentNo, b)
  const newYes = side === 'YES' ? currentYes + newShares : currentYes
  const newNo = side === 'NO' ? currentNo + newShares : currentNo
  const priceAfter = getPrice(newYes, newNo, b)
  return {
    priceBefore,
    priceAfter,
    impact: Math.abs(priceAfter - priceBefore),
  }
}

/**
 * Given a desired starting probability (0–1), compute the initial share counts
 * that produce that price at the given liquidity b.
 *
 * In LMSR, price(YES) = exp(yes/b) / (exp(yes/b) + exp(no/b))
 * Setting yes=0, we solve: p = 1 / (1 + exp(no/b))
 * => no = -b * ln(p / (1 - p))  (yes stays at 0, no can be negative — clamp to 0)
 *
 * Simpler: offset both so yes=0 when p=0.5, scale by ln odds.
 */
export function getInitialShares(
  probability: number,
  b: number = DEFAULT_B
): MarketShares {
  const p = Math.max(0.01, Math.min(0.99, probability))
  // yes - no = b * ln(p / (1-p))
  const logOdds = Math.log(p / (1 - p))
  // Set midpoint: yes = b*logOdds/2, no = -b*logOdds/2
  const yesShares = (b * logOdds) / 2
  const noShares = -(b * logOdds) / 2
  return { yesShares, noShares }
}

/**
 * Given a points budget, binary-search for how many shares that buys.
 */
export function getSharesForPoints(
  currentYes: number,
  currentNo: number,
  pointsBudget: number,
  side: 'YES' | 'NO',
  b: number = DEFAULT_B
): number {
  let lo = 0
  let hi = pointsBudget * 10 // generous upper bound
  for (let i = 0; i < 64; i++) {
    const mid = (lo + hi) / 2
    const cost = getCost(currentYes, currentNo, mid, side, b)
    if (cost < pointsBudget) {
      lo = mid
    } else {
      hi = mid
    }
  }
  return lo
}
