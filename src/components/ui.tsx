import { ReactNode, useEffect, useRef, useState } from 'react'
import { Link, NavLink, useLocation } from 'react-router-dom'

type IP = { size?: number; color?: string; width?: number; className?: string }
const S = ({ size = 18, color = 'currentColor', width = 2, className, children }: IP & { children: ReactNode }) => (
  <svg className={className} width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={width} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{children}</svg>
)
export const Icon = {
  Arrow: (p: IP) => <S width={2.2} {...p} className={'arrow ' + (p.className || '')}><path d="M5 12h14M13 6l6 6-6 6" /></S>,
  Check: (p: IP) => <S width={2.4} {...p}><path d="M5 12l5 5 9-10" /></S>,
  X: (p: IP) => <S {...p}><path d="M6 6l12 12M18 6L6 18" /></S>,
  Plus: (p: IP) => <S width={2.2} {...p}><path d="M12 5v14M5 12h14" /></S>,
  Upload: (p: IP) => <S {...p}><path d="M12 16V4M6 10l6-6 6 6M4 20h16" /></S>,
  Link: (p: IP) => <S {...p}><path d="M10 13a5 5 0 0 0 7.5.5l3-3a5 5 0 0 0-7-7l-1.7 1.7" /><path d="M14 11a5 5 0 0 0-7.5-.5l-3 3a5 5 0 0 0 7 7l1.7-1.7" /></S>,
  Video: (p: IP) => <S {...p}><rect x="3" y="5" width="18" height="14" rx="3" /><path d="M10 9.5v5l4.5-2.5z" /></S>,
  Scissors: (p: IP) => <S {...p}><circle cx="6" cy="6" r="3" /><circle cx="6" cy="18" r="3" /><path d="M20 4L8.1 15.9M14.5 14.5L20 20M8.1 8.1L12 12" /></S>,
  Calendar: (p: IP) => <S {...p}><rect x="3" y="4" width="18" height="17" rx="3" /><path d="M3 9h18M8 2v4M16 2v4M8 14l2.5 2.5L16 12" /></S>,
  Bolt: (p: IP) => <S {...p}><path d="M13 2L4 14h7l-1 8 9-12h-7z" /></S>,
  Captions: (p: IP) => <S {...p}><rect x="2" y="5" width="20" height="14" rx="3" /><path d="M6 12h4M12 12h6M6 15h8M16 15h2" /></S>,
  Zoom: (p: IP) => <S {...p}><circle cx="11" cy="11" r="7" /><path d="M21 21l-4.3-4.3M11 8v6M8 11h6" /></S>,
  Sound: (p: IP) => <S {...p}><path d="M11 5L6 9H2v6h4l5 4z" /><path d="M15.5 8.5a5 5 0 0 1 0 7M19 5a10 10 0 0 1 0 14" /></S>,
  Phone: (p: IP) => <S {...p}><rect x="7" y="2" width="10" height="20" rx="3" /><path d="M11 18h2" /></S>,
  Lock: (p: IP) => <S {...p}><rect x="4" y="11" width="16" height="10" rx="2" /><path d="M8 11V7a4 4 0 0 1 8 0v4" /></S>,
  Mail: (p: IP) => <S {...p}><rect x="3" y="5" width="18" height="14" rx="3" /><path d="M3 7l9 6 9-6" /></S>,
  Copy: (p: IP) => <S {...p}><rect x="9" y="9" width="12" height="12" rx="2" /><path d="M5 15V5a2 2 0 0 1 2-2h10" /></S>,
  Menu: (p: IP) => <S {...p}><path d="M4 7h16M4 12h16M4 17h16" /></S>,
  Download: (p: IP) => <S {...p}><path d="M12 4v12M6 10l6 6 6-6M4 20h16" /></S>,
  External: (p: IP) => <S {...p}><path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5" /></S>,
  Refresh: (p: IP) => <S {...p}><path d="M20 11a8 8 0 1 0-2.3 5.7M20 4v7h-7" /></S>,
  Logout: (p: IP) => <S {...p}><path d="M15 4h4a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1h-4M10 17l-5-5 5-5M5 12h11" /></S>,
}

export function LogoMark({ size = 32 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true">
      <rect width="32" height="32" rx="9" fill="#111113" />
      <rect x="7" y="9" width="3" height="14" rx="1.5" fill="#FFFFFF" />
      <path d="M14 10.2v11.6c0 .8.9 1.3 1.6.9l9.2-5.8c.6-.4.6-1.3 0-1.7l-9.2-5.8c-.7-.4-1.6.1-1.6.8z" fill="var(--accent)" />
    </svg>
  )
}

export function Logo() {
  return (
    <Link to="/" className="logo" aria-label="Clipweek home">
      <LogoMark />
      <span>clipweek</span>
    </Link>
  )
}

export function Nav({ center }: { center?: ReactNode }) {
  const [scrolled, setScrolled] = useState(false)
  const [open, setOpen] = useState(false)
  const loc = useLocation()
  useEffect(() => {
    const on = () => setScrolled(window.scrollY > 8)
    on(); window.addEventListener('scroll', on, { passive: true })
    return () => window.removeEventListener('scroll', on)
  }, [])
  useEffect(() => setOpen(false), [loc.pathname, loc.hash])
  const home = loc.pathname === '/'
  const sec = (id: string) => (home ? `#${id}` : `/#${id}`)
  return (
    <header className={'nav' + (scrolled || open ? ' scrolled' : '')}>
      <div className="nav-inner">
        <Logo />
        {center ?? (
          <nav aria-label="Main" className="nav-links">
            <a href={sec('how')} onClick={(e) => goSection(e, 'how', home)}>How it works</a>
            <a href={sec('examples')} onClick={(e) => goSection(e, 'examples', home)}>Examples</a>
            <a href={sec('pricing')} onClick={(e) => goSection(e, 'pricing', home)}>Pricing</a>
            <a href={sec('faq')} onClick={(e) => goSection(e, 'faq', home)}>FAQ</a>
          </nav>
        )}
        <div className="nav-cta">
          <NavLink to="/orders" className="link">My orders</NavLink>
          {!center && <Link to="/order" className="btn btn-dark">Start free <Icon.Arrow size={16} /></Link>}
          {!center && (
            <button className="menu-btn" aria-label={open ? 'Close menu' : 'Open menu'} aria-expanded={open} onClick={() => setOpen(!open)}>
              {open ? <Icon.X size={20} /> : <Icon.Menu size={20} />}
            </button>
          )}
        </div>
      </div>
      {!center && (
        <div className={'mobile-menu' + (open ? ' open' : '')}>
          <a href={sec('how')} onClick={(e) => goSection(e, 'how', home)}>How it works</a>
          <a href={sec('examples')} onClick={(e) => goSection(e, 'examples', home)}>Examples</a>
          <a href={sec('pricing')} onClick={(e) => goSection(e, 'pricing', home)}>Pricing</a>
          <a href={sec('faq')} onClick={(e) => goSection(e, 'faq', home)}>FAQ</a>
          <Link to="/orders">My orders</Link>
        </div>
      )}
    </header>
  )
}

function goSection(e: React.MouseEvent, id: string, home: boolean) {
  if (!home) return
  const el = document.getElementById(id)
  if (el) { e.preventDefault(); el.scrollIntoView({ behavior: 'smooth' }); history.replaceState(null, '', `#${id}`) }
}

export function Footer() {
  return (
    <footer className="footer">
      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
        <LogoMark size={24} />
        <span style={{ fontFamily: 'var(--display)', fontWeight: 800, fontSize: 17, color: 'var(--ink)', letterSpacing: '-0.03em' }}>clipweek</span>
        <span>· Short-form clipping studio · © {new Date().getFullYear()}</span>
      </div>
      <nav aria-label="Footer">
        <Link to="/#pricing">Pricing</Link>
        <Link to="/#faq">FAQ</Link>
        <Link to="/orders">My orders</Link>
        <Link to="/terms">Terms</Link>
        <Link to="/privacy">Privacy</Link>
        <Link to="/contact">Contact</Link>
      </nav>
    </footer>
  )
}

/** Fade-and-rise on scroll. */
export function Reveal({ children, delay = 0, as: As = 'div', className = '', style }: { children: ReactNode; delay?: number; as?: any; className?: string; style?: React.CSSProperties }) {
  const ref = useRef<HTMLElement>(null)
  const [inView, setIn] = useState(false)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { setIn(true); io.disconnect() } }, { threshold: 0.12, rootMargin: '0px 0px -40px 0px' })
    io.observe(el)
    return () => io.disconnect()
  }, [])
  return <As ref={ref} className={`reveal ${inView ? 'in' : ''} ${className}`} style={{ transitionDelay: `${delay}ms`, ...style }}>{children}</As>
}

let toastSet: ((m: string | null) => void) | null = null
export function toast(msg: string) { toastSet?.(msg) }
export function ToastHost() {
  const [msg, setMsg] = useState<string | null>(null)
  useEffect(() => { toastSet = setMsg; return () => { toastSet = null } }, [])
  useEffect(() => { if (!msg) return; const t = setTimeout(() => setMsg(null), 2800); return () => clearTimeout(t) }, [msg])
  return msg ? <div className="toast" role="status">{msg}</div> : null
}

export function Status({ s }: { s: string }) {
  const label: Record<string, string> = { new: 'Received', awaiting_payment: 'Awaiting payment', in_progress: 'Editing now', delivered: 'Delivered', cancelled: 'Cancelled', failed: 'Needs attention' }
  return <span className={`status ${s}`}>{label[s] || s}</span>
}

export function Spinner({ dark }: { dark?: boolean }) { return <span className={'spinner' + (dark ? ' dark' : '')} aria-hidden="true" /> }

export function useTitle(t: string) { useEffect(() => { document.title = t ? `${t} · Clipweek` : 'Clipweek — one long video, a week of shorts' }, [t]) }
