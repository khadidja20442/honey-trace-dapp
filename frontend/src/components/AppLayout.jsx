import { useEffect } from 'react'
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom'
import { actorNavigation } from '../config/navigation.js'
import WalletStatus from './WalletStatus.jsx'
import MockControls from './MockControls.jsx'
import MockSessionProvider from '../contexts/MockSessionProvider.jsx'
import '../mock.css'

function NavigationItem({ to, symbol, children, end = false }) {
  return (
    <NavLink to={to} end={end} className={({ isActive }) => `nav-link${isActive ? ' is-active' : ''}`}>
      <span className="nav-symbol" aria-hidden="true">{symbol}</span>
      <span>{children}</span>
    </NavLink>
  )
}

export default function AppLayout() {
  return <MockSessionProvider><LayoutContent /></MockSessionProvider>
}

function LayoutContent() {
  const { pathname } = useLocation()
  const pageLabel = actorNavigation.find((item) => item.path === pathname)?.label
    ?? (pathname === '/' ? 'Overview' : pathname.startsWith('/lot/') ? 'Batch traceability' : pathname === '/traceability' ? 'Traceability' : 'Page not found')

  useEffect(() => {
    document.title = `${pageLabel} | HoneyTrace`
    window.scrollTo(0, 0)
  }, [pathname, pageLabel])

  return (
    <div className="app-shell">
      <a className="skip-link" href="#main-content">Skip to main content</a>
      <aside className="sidebar">
        <Link to="/" className="brand" aria-label="HoneyTrace home">
          <img src="/honeytrace.svg" width="40" height="40" alt="" />
          <span>HoneyTrace<small>From hive to shelf.</small></span>
        </Link>
        <nav aria-label="Main navigation">
          <p className="nav-group-label">Discover</p>
          <NavigationItem to="/" symbol="⌂" end>Overview</NavigationItem>
          <NavigationItem to="/traceability" symbol="#">Trace a batch</NavigationItem>
          <p className="nav-group-label">Supply chain workspaces</p>
          <div className="actor-navigation">
            {actorNavigation.map((item) => <NavigationItem key={item.path} to={item.path} symbol={item.symbol}>{item.label}</NavigationItem>)}
          </div>
        </nav>
        <div className="sidebar-note"><span className="small-label">One shared journey</span><p>Every step helps tell the story behind your honey.</p></div>
      </aside>

      <div className="app-body">
        <header className="topbar"><span className="breadcrumb">HoneyTrace <span aria-hidden="true">/</span> <strong>{pageLabel}</strong></span><WalletStatus role="Real wallet" /></header>
        <MockControls />
        <main id="main-content" className="main-content"><Outlet /></main>
        <footer className="footer"><span>HoneyTrace</span><span>Honey supply chain traceability</span></footer>
      </div>
    </div>
  )
}
