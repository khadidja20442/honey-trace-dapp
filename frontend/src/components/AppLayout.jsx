import { useEffect } from 'react'
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom'
import { actorNavigation } from '../config/navigation.js'
import WalletStatus from './WalletStatus.jsx'
import NetworkControls from './NetworkControls.jsx'
import ChainStatus from './ChainStatus.jsx'
import { useContractSession } from '../hooks/useContractSession.js'
import ContractSessionProvider from '../contexts/ContractSessionProvider.jsx'
import WalletProvider from '../contexts/WalletProvider.jsx'
import HoneyBackdrop from './HoneyBackdrop.jsx'
import AppIcon from './AppIcon.jsx'
import '../mock.css'

const navigationIcons = { '/': 'home', '/traceability': 'search', '/beekeeper': 'hive', '/laboratory': 'lab', '/processor': 'jar', '/distributor': 'truck', '/retailer': 'store', '/admin': 'shield' }

function NavigationItem({ to, children, end = false }) {
  return (
    <NavLink to={to} end={end} className={({ isActive }) => `nav-link${isActive ? ' is-active' : ''}`}>
      <span className="nav-symbol"><AppIcon name={navigationIcons[to]} size={23} /></span>
      <span>{children}</span>
    </NavLink>
  )
}

export default function AppLayout() {
  return <WalletProvider><ContractSessionProvider><LayoutContent /></ContractSessionProvider></WalletProvider>
}

function LayoutContent() {
  const { pathname } = useLocation()
  const { isDemo } = useContractSession()
  const pageLabel = actorNavigation.find((item) => item.path === pathname)?.label
    ?? (pathname === '/' ? 'Overview' : pathname.startsWith('/lot/') ? 'Batch traceability' : pathname === '/traceability' ? 'Traceability' : 'Page not found')

  useEffect(() => {
    document.title = `${pageLabel} | HoneyTrace`
    window.scrollTo(0, 0)
  }, [pathname, pageLabel])

  return (
    <div className={`app-shell${pathname === '/' ? ' is-home' : ''}`}> 
      <a className="skip-link" href="#main-content">Skip to main content</a>
      <aside className="sidebar">
        <Link to="/" className="brand" aria-label="HoneyTrace home">
          <img src="/honeytrace.svg" width="40" height="40" alt="" />
          <span>HoneyTrace</span>
        </Link>
        <nav aria-label="Main navigation">
          <NavigationItem to="/" symbol="⌂" end>Overview</NavigationItem>
          <NavigationItem to="/traceability" symbol="#">Trace a batch</NavigationItem>
          <p className="nav-group-label">Workspaces</p>
          <div className="actor-navigation">
            {actorNavigation.map((item) => <NavigationItem key={item.path} to={item.path} symbol={item.symbol}>{item.label}</NavigationItem>)}
          </div>
        </nav>
        <div className="sidebar-note"><span className="small-label">One shared journey</span><p>Every step helps tell the story behind your honey.</p></div>
      </aside>

      <div className="app-body">
        {pathname === '/' && <HoneyBackdrop />}
        <header className="topbar"><NetworkControls /><WalletStatus /></header>
        <main id="main-content" className="main-content"><ChainStatus /><div className="route-content" key={pathname}><Outlet /></div></main>
        <footer className="footer"><span>HoneyTrace <span className="footer-divider">/</span> From hive to shelf</span><span>{isDemo ? 'Demo · local simulation' : 'Blockchain traceability'}</span></footer>
      </div>
    </div>
  )
}
