import { NextResponse } from 'next/server'
import { createServerSupabaseClient } from '@/lib/supabase-server'

export async function GET(request: Request) {
  const requestUrl = new URL(request.url)
  const code = requestUrl.searchParams.get('code')
  const next = requestUrl.searchParams.get('next') ?? '/'

  if (code) {
    const supabase = await createServerSupabaseClient()
    const { data, error } = await supabase.auth.exchangeCodeForSession(code)

    if (!error && data.user) {
      // Ensure user row exists (trigger handles it, but belt-and-suspenders)
      const { data: existing } = await supabase
        .from('users')
        .select('id')
        .eq('id', data.user.id)
        .maybeSingle()

      if (!existing) {
        const displayName = data.user.email?.split('@')[0] ?? 'anonymous'
        await supabase.from('users').insert({
          id: data.user.id,
          display_name: displayName,
          points_balance: 1000,
        })
      }
    }
  }

  return NextResponse.redirect(new URL(next, requestUrl.origin))
}
