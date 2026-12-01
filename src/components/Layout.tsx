import { useEffect } from 'react'
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom'
import Logo from './Logo'
import { MODEL, formatDate } from '../lib/model'

export default function Layout() {
  const { pathname } = useLocation()
  useEffect(() => {
    window.scrollTo(0, 0)
  }, [pathname])

  return (
    <div className="site">
      <a className="skip-link" href="#main">Skip to content</a>
      <header className="site-header">
        <div className="wrap site-header-inner">
          <Link to="/" className="brand-link" aria-label="Lead Line Lens, home">
            <Logo />
          </Link>
          <nav className="site-nav" aria-label="Main">
            <NavLink to="/check">Check an address</NavLink>
            <NavLink to="/map">Map</NavLink>
            <NavLink to="/how-it-works">How it works</NavLink>
          </nav>
        </div>
      </header>

      <main id="main" className="site-main">
        <Outlet />
      </main>

      <footer className="site-footer">
        <div className="wrap site-footer-inner">
          <p className="footer-note">
            Lead Line Lens shows the city&apos;s records and a model estimate. It is not a test of your water. For a
            free lead test kit, call <strong>311</strong>.
          </p>
          <p className="footer-meta">
            Data:{' '}
            <a href="https://data.cityofnewyork.us/d/jqfp-uff7" target="_blank" rel="noreferrer">
              NYC DEP service line inventory
            </a>{' '}
            (updated {formatDate(MODEL.data_as_of)}) and{' '}
            <a href="https://data.cityofnewyork.us/d/64uk-42ks" target="_blank" rel="noreferrer">
              PLUTO
            </a>
            . Built by Shourya Mehta for Sustainabytes ·{' '}
            <a href="https://github.com/shourya0mehta/lead-line-lens" target="_blank" rel="noreferrer">
              Code on GitHub
            </a>
          </p>
        </div>
      </footer>
    </div>
  )
}
