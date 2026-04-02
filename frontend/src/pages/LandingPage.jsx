import { Link } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'

const LandingPage = () => {
  const { isAuthenticated } = useAuth()

  return (
    <div className="page landing">
      <div className="bg-shape bg-shape-top" aria-hidden="true"></div>
      <div className="bg-shape bg-shape-bottom" aria-hidden="true"></div>

      <header className="topbar content-wrap reveal reveal-1">
        <div className="brand">splitwise clone</div>
        <nav>
          <a href="#how-it-works">How it works</a>
          <a href="#proof">Proof</a>
          <Link to={isAuthenticated ? '/app' : '/auth'} className="btn btn-small btn-outline">
            {isAuthenticated ? 'Dashboard' : 'Sign in'}
          </Link>
        </nav>
      </header>

      <main>
        <section className="hero content-wrap" id="hero">
          <p className="kicker reveal reveal-1">Shared expenses. Zero friction.</p>
          <h1 className="reveal reveal-2">
            The cleanest way to split bills,
            <span>without awkward money conversations.</span>
          </h1>
          <p className="hero-copy reveal reveal-3">
            Built for roommates, travel squads, couples, and project teams. Our system tracks who paid,
            who owes, and what to settle next, so your group stays transparent and stress-free.
          </p>
          <div className="hero-actions reveal reveal-4">
            <Link to={isAuthenticated ? '/app' : '/auth'} className="btn btn-primary">
              {isAuthenticated ? 'Open dashboard' : 'Start free'}
            </Link>
            <a href="#how-it-works" className="btn btn-ghost">See flow</a>
          </div>
          <div className="metrics reveal reveal-4" id="proof">
            <article>
              <p className="metric-value">3 split modes</p>
              <p className="metric-label">equal, percentage, exact</p>
            </article>
            <article>
              <p className="metric-value">Real-time balances</p>
              <p className="metric-label">per user, per group</p>
            </article>
            <article>
              <p className="metric-value">Activity timeline</p>
              <p className="metric-label">every action is traceable</p>
            </article>
          </div>
        </section>

        <section className="section content-wrap" id="how-it-works">
          <h2 className="section-title reveal reveal-1">UX strategy by design</h2>
          <p className="section-intro reveal reveal-2">
            We apply progressive disclosure: simple actions first, advanced split logic only when needed.
            This reduces cognitive load and increases successful expense submission.
          </p>
          <div className="card-grid">
            <article className="card reveal reveal-1">
              <h3>1. Capture</h3>
              <p>Create a group and add members in seconds.</p>
            </article>
            <article className="card reveal reveal-2">
              <h3>2. Clarify</h3>
              <p>Choose equal, percentage, or exact split based on real-world context.</p>
            </article>
            <article className="card reveal reveal-3">
              <h3>3. Close</h3>
              <p>Settle with clear balances and a transparent activity feed.</p>
            </article>
          </div>
        </section>

        <section className="section content-wrap methodology">
          <h2 className="section-title reveal reveal-1">Marketing framework: AARRR</h2>
          <div className="steps reveal reveal-2">
            <p><strong>Acquire:</strong> Strong value proposition and trust signals on first view.</p>
            <p><strong>Activate:</strong> Auth page removes friction with direct login or quick sign-up.</p>
            <p><strong>Retain:</strong> Ongoing clarity with balances and activity updates.</p>
            <p><strong>Referral:</strong> Shared groups naturally bring in new users.</p>
          </div>
        </section>

        <section className="section cta-band content-wrap reveal reveal-2">
          <h2>Ready to stop spreadsheet chaos?</h2>
          <p>Launch your first group and settle smarter today.</p>
          <Link to={isAuthenticated ? '/app' : '/auth'} className="btn btn-primary">
            {isAuthenticated ? 'Go to dashboard' : 'Go to login'}
          </Link>
        </section>
      </main>
    </div>
  )
}

export default LandingPage
