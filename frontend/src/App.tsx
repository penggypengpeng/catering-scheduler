import { useEffect, useState } from 'react'

type HealthStatus = {
  status: string
  database: string
}

export default function App() {
  const [health, setHealth] = useState<HealthStatus | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    fetch('/api/health')
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`)
        return res.json()
      })
      .then(setHealth)
      .catch((err) => setError(err.message))
  }, [])

  return (
    <main className="min-h-screen bg-slate-50 p-8 text-slate-900">
      <div className="mx-auto max-w-xl rounded-lg border border-slate-200 bg-white p-6 shadow-sm">
        <h1 className="text-xl font-semibold">Catering Roster & Availability</h1>
        <p className="mt-2 text-sm text-slate-600">
          API Status:{' '}
          {error ? (
            <span className="font-medium text-red-600">{error}</span>
          ) : health ? (
            <span className="font-medium text-emerald-600">
              {health.status} (DB: {health.database})
            </span>
          ) : (
            <span>Checking...</span>
          )}
        </p>
      </div>
    </main>
  )
}