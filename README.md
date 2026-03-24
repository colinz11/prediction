# Forecast — Prediction Markets for Friend Groups

A web-based prediction market game where friend groups create and trade on personal markets.
No real money — points only.

## Tech Stack

- **Frontend**: Next.js 14 (App Router) + Tailwind CSS
- **Database**: Supabase (Postgres + Auth + Real-time)
- **Hosting**: Vercel
- **Pricing**: LMSR (Logarithmic Market Scoring Rule) AMM

## Local Development

### 1. Clone and install

```bash
git clone <repo>
cd prediction
npm install
```

### 2. Create a Supabase project

1. Go to [supabase.com](https://supabase.com) and create a new project
2. In the SQL Editor, run the migration file: `supabase/migrations/001_initial.sql`
3. In Authentication > Settings, enable Magic Links (Email OTP)
4. Copy your **Project URL** and **anon/public key**

### 3. Set up environment variables

Create `.env.local`:

```env
NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-anon-key-here
```

### 4. Run locally

```bash
npm run dev
```

Visit [http://localhost:3000](http://localhost:3000)

## Deploy to Vercel

### 1. Push to GitHub

```bash
git add .
git commit -m "Initial commit"
git push origin main
```

### 2. Import to Vercel

1. Go to [vercel.com](https://vercel.com) and click **Add New Project**
2. Import your GitHub repository
3. Add environment variables in Vercel project settings:
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
4. Click **Deploy**

Or deploy via CLI:

```bash
npm install -g vercel
vercel --prod
```

### 3. Configure Supabase redirect URLs

In Supabase Dashboard > Authentication > URL Configuration:

- **Site URL**: `https://your-app.vercel.app`
- **Redirect URLs**: `https://your-app.vercel.app/auth/callback`

## Key Parameters

| Parameter | Default | Effect |
|---|---|---|
| `b` (liquidity constant) | 100 | Higher = price moves less per trade |
| Starting points balance | 1000 | Points given to each new user |
| Max points per trade | 500 | Prevents any one person dominating |

## Features

- Magic link authentication (passwordless)
- LMSR automated market maker pricing
- Real-time price updates via Supabase subscriptions
- Price history chart (recharts)
- Market creation with custom starting probability slider
- Trade execution with live preview (shares received, price impact)
- Market resolution with automatic payouts to winners
- Leaderboard with win rate and calibration score
- OpenGraph share cards for iMessage/WhatsApp previews
