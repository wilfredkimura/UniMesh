import { useEffect, useState } from 'react'

type CampusId = 'A' | 'B' | 'C'
type Observation = {
  api: 'reachable' | 'unknown'
  database: 'ready' | 'unavailable' | 'unknown'
  observedAt: number
}

const campuses: { id: CampusId; name: string; base: string | null }[] = [
  { id: 'A', name: 'Campus A', base: import.meta.env.VITE_API_A_URL || (import.meta.env.DEV ? '/campus-a' : null) },
  { id: 'B', name: 'Campus B', base: import.meta.env.VITE_API_B_URL || (import.meta.env.DEV ? '/campus-b' : null) },
  { id: 'C', name: 'Campus C', base: import.meta.env.VITE_API_C_URL || (import.meta.env.DEV ? '/campus-c' : null) },
]

async function measure(base: string, signal: AbortSignal): Promise<Observation> {
  const prefix = base.replace(/\/$/, '')
  const [live, ready] = await Promise.all([
    fetch(`${prefix}/api/v1/health/live`, { cache: 'no-store', signal }).catch(() => null),
    fetch(`${prefix}/api/v1/health/ready`, { cache: 'no-store', signal }).catch(() => null),
  ])

  return {
    api: live?.ok ? 'reachable' : 'unknown',
    database: live?.ok ? ready?.ok ? 'ready' : ready?.status === 503 ? 'unavailable' : 'unknown' : 'unknown',
    observedAt: Date.now(),
  }
}

function App() {
  const [observations, setObservations] = useState<Partial<Record<CampusId, Observation>>>({})
  const [refresh, setRefresh] = useState(0)
  const [updating, setUpdating] = useState(true)
  const [now, setNow] = useState(Date.now())

  useEffect(() => {
    let active = true
    let controller: AbortController | null = null

    const check = async () => {
      controller?.abort()
      controller = new AbortController()
      const current = controller
      setUpdating(true)
      const timeout = window.setTimeout(() => current.abort(), 3500)

      try {
        const results = await Promise.all(campuses.map(async (campus) =>
          [campus.id, campus.base ? await measure(campus.base, current.signal) : null] as const,
        ))
        if (active) {
          setObservations(Object.fromEntries(results))
          setNow(Date.now())
        }
      } finally {
        window.clearTimeout(timeout)
        if (active) setUpdating(false)
      }
    }

    void check()
    const interval = window.setInterval(() => void check(), 5000)
    const clock = window.setInterval(() => setNow(Date.now()), 1000)
    return () => {
      active = false
      controller?.abort()
      window.clearInterval(interval)
      window.clearInterval(clock)
    }
  }, [refresh])

  const observed = campuses.filter(({ id }) => observations[id]?.api === 'reachable').length
  const configured = campuses.filter(({ base }) => base).length

  return (
    <main className="site-shell">
      <div className="page-frame">
        <header className="site-header">
          <div className="brand"><span className="brand-mark" aria-hidden="true">U<span>.</span></span><span>UniMesh<span className="brand-caption"> / campus systems</span></span></div>
          <div className="header-right"><span className="edition">FIELD REPORT 001</span><span className="header-dot" aria-hidden="true" /><span>Foundation preview</span></div>
        </header>

        <section className="intro" aria-labelledby="page-title">
          <div className="intro-copy">
            <p className="eyebrow">Distributed student information system <span aria-hidden="true">/</span> 2026</p>
            <h1 id="page-title">One university.<br /><em>Three points of presence.</em></h1>
            <p className="lead">A clearer view of the services connecting our campuses. This early preview checks real API responses. Student records and protected network telemetry are still in development.</p>
          </div>
          <div className="intro-aside"><span className="aside-index">01 / 03</span><span className="aside-rule" /><p>Academic continuity starts with knowing what is available, and being honest about what is not.</p></div>
        </section>

        <section className="board" aria-labelledby="board-title">
          <div className="board-header">
            <div><p className="eyebrow">Service observations</p><h2 id="board-title">Campus signal board</h2></div>
            <div className="board-controls"><span className="update-text" aria-live="polite">{updating ? 'Checking services...' : `Last refresh ${new Date(now).toLocaleTimeString()}`}</span><button className="refresh-button" type="button" onClick={() => setRefresh((value) => value + 1)} disabled={updating}>Refresh <span aria-hidden="true">&nearr;</span></button></div>
          </div>

          <div className="summary-strip">
            <div><span className="summary-number">{observed}<span className="summary-denominator"> / {configured}</span></span><span className="summary-label">Configured APIs responding</span></div>
            <p>Each signal comes from a browser request to a campus API. A missing reply is <strong>unknown</strong>, not proof that a server is stopped.</p>
          </div>

          <div className="campus-grid">
            {campuses.map(({ id, name, base }, index) => {
              const sample = observations[id]
              const stale = !!sample && now - sample.observedAt > 12000
              const apiLabel = !base ? 'Not configured' : !sample || stale ? 'Unknown' : sample.api === 'reachable' ? 'Responding' : 'Not verified'
              const dbLabel = !base ? 'Not configured' : !sample || stale || sample.api !== 'reachable' ? 'Unknown' : sample.database === 'ready' ? 'Ready' : sample.database === 'unavailable' ? 'Unavailable' : 'Unknown'
              const tone = !stale && sample?.api === 'reachable' ? 'positive' : 'muted'

              return (
                <article className={`campus-card ${index === 0 ? 'campus-card-primary' : ''}`} key={id}>
                  <div className="card-top"><span className="campus-counter">0{index + 1} / CAMPUS {id}</span><span className={`signal ${tone}`} aria-hidden="true" /></div>
                  <div className="campus-symbol" aria-hidden="true">{id}</div>
                  <h3>{name}</h3>
                  <p className="card-subtitle">{base ? 'API entry point configured' : 'No API URL configured for this site'}</p>
                  <dl className="status-list"><div><dt>API service</dt><dd className={apiLabel === 'Responding' ? 'ok' : ''}>{apiLabel}</dd></div><div><dt>Database access</dt><dd className={dbLabel === 'Ready' ? 'ok' : ''}>{dbLabel}</dd></div></dl>
                  <p className="observed-at">{stale ? 'Observation is stale' : sample ? `Observed ${new Date(sample.observedAt).toLocaleTimeString()}` : base ? 'Waiting for first observation' : 'No observation possible'}</p>
                </article>
              )
            })}
          </div>
        </section>

        <section className="notes-grid" aria-label="Preview context"><div><span className="note-number">01</span><h2>What you are seeing</h2><p>Live process and database readiness checks. A responding API does not confirm replica quorum, an election, or the health of another campus.</p></div><div><span className="note-number">02</span><h2>What comes next</h2><p>Secured student workflows, role based access, and a restricted Network Control Centre backed by actual replica set measurements.</p></div></section>
        <footer className="site-footer"><span>UNIMESH / BUILT FOR CONNECTED CAMPUSES</span><span>Prototype only. Synthetic records, no personal data.</span></footer>
      </div>
    </main>
  )
}

export default App
