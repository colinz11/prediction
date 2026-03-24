export default function Loading() {
  return (
    <div className="max-w-4xl mx-auto px-4 py-8">
      <div className="flex items-center justify-between mb-6">
        <div className="h-7 w-40 bg-slate-700 rounded-lg animate-pulse" />
        <div className="h-9 w-32 bg-slate-700 rounded-lg animate-pulse" />
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        {[...Array(4)].map((_, i) => (
          <div key={i} className="bg-slate-800 border border-slate-700 rounded-xl p-5 space-y-3">
            <div className="h-5 bg-slate-700 rounded animate-pulse" />
            <div className="h-5 w-2/3 bg-slate-700 rounded animate-pulse" />
            <div className="flex justify-between items-end mt-2">
              <div className="h-10 w-20 bg-slate-700 rounded animate-pulse" />
              <div className="h-4 w-16 bg-slate-700 rounded animate-pulse" />
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}
