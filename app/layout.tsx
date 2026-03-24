import type { Metadata } from 'next'
import './globals.css'
import Nav from '@/components/Nav'
import { Toaster } from 'sonner'

export const metadata: Metadata = {
  title: 'Forecast — Prediction Markets',
  description: 'Trade on predictions with your friend group',
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className="h-full antialiased">
      <body className="min-h-full flex flex-col bg-slate-900 text-white font-sans">
        <Nav />
        <main className="flex-1 pb-12">{children}</main>
        <Toaster theme="dark" position="bottom-right" richColors />
      </body>
    </html>
  )
}
