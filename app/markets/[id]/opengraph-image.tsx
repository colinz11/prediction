import { ImageResponse } from 'next/og'
import { getPrice } from '@/lib/amm'

export const runtime = 'edge'
export const alt = 'Forecast market'
export const size = { width: 1200, height: 630 }
export const contentType = 'image/png'

export default async function OgImage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params

  // Fetch market data directly via REST (edge-compatible)
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!
  const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!

  let market: { title: string; yes_shares: number; no_shares: number; end_date: string; resolved: boolean; outcome: boolean | null } | null = null
  try {
    const res = await fetch(
      `${supabaseUrl}/rest/v1/markets?id=eq.${id}&select=title,yes_shares,no_shares,end_date,resolved,outcome`,
      { headers: { apikey: supabaseKey, Authorization: `Bearer ${supabaseKey}` } }
    )
    const data = await res.json()
    market = data?.[0] ?? null
  } catch {
    // fallback to defaults
  }

  const price = market
    ? Math.round(getPrice(Number(market.yes_shares), Number(market.no_shares)) * 100)
    : 50

  const title = market?.title ?? 'Prediction Market'

  const diff = market ? new Date(market.end_date).getTime() - Date.now() : 0
  const days = Math.floor(diff / 86400000)
  const timeLabel = diff <= 0 ? 'Ended' : `${days}d remaining`

  return new ImageResponse(
    (
      <div
        style={{
          background: 'linear-gradient(135deg, #0f172a 0%, #1e1b4b 100%)',
          width: '100%',
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          padding: '60px',
          fontFamily: 'sans-serif',
        }}
      >
        <div style={{ color: '#818cf8', fontSize: 28, fontWeight: 700, marginBottom: 40 }}>
          Forecast
        </div>
        <div
          style={{
            color: 'white',
            fontSize: 52,
            fontWeight: 800,
            lineHeight: 1.2,
            flex: 1,
            maxWidth: 900,
          }}
        >
          {title}
        </div>
        <div style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between' }}>
          <div>
            <div style={{ color: '#94a3b8', fontSize: 22, marginBottom: 8 }}>
              {market?.resolved ? 'Resolved' : 'Current probability'}
            </div>
            <div
              style={{
                color: market?.resolved ? (market.outcome ? '#4ade80' : '#f87171') : 'white',
                fontSize: 96,
                fontWeight: 900,
                lineHeight: 1,
              }}
            >
              {market?.resolved ? (market.outcome ? 'YES' : 'NO') : `${price}%`}
            </div>
            {!market?.resolved && (
              <div style={{ color: '#94a3b8', fontSize: 24, marginTop: 4 }}>chance of YES</div>
            )}
          </div>
          <div style={{ color: '#64748b', fontSize: 20, textAlign: 'right' }}>
            {timeLabel}
          </div>
        </div>
      </div>
    ),
    { ...size }
  )
}
