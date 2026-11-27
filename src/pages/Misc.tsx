import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Footer, Icon, Nav, Spinner, Status, toast, useTitle } from '../components/ui'
import { planById } from '../config'
import { fmtDate, forgetOrder, savedOrders, shortId, trackPath } from '../orders'
import { backendReady, supabase } from '../supabase'

function Page({ children }: { children: React.ReactNode }) {
  return <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column' }}><Nav /><div style={{ flex: 1 }}>{children}</div><Footer /></div>
}

export function MyOrders() {
  useTitle('My orders')
  const nav = useNavigate()
  const [rows, setRows] = useState<any[] | null>(null)
  const [lookup, setLookup] = useState('')
  const [lookupErr, setLookupErr] = useState('')

  async function load() {
    const list = savedOrders()
    if (!backendReady || list.length === 0) { setRows(list.map((s) => ({ ...s, status: null }))); return }
    const res = await Promise.all(list.map(async (s) => {
      const { data } = await supabase.rpc('get_order', { p_id: s.id, p_token: s.token })
      return data ? { ...s, status: data.order.status, paid: data.order.paid, clips: (data.deliveries || []).length, created: data.order.created_at } : { ...s, status: 'missing' }
    }))
    setRows(res)
  }
  useEffect(() => { load() }, [])

  function open(e: React.FormEvent) {
    e.preventDefault()
    const m = lookup.match(/track\/([0-9a-f-]{36})\?t=([\w-]+)/i)
    if (!m) { setLookupErr('Paste the full tracking link from your confirmation, e.g. …/track/1a2b…?t=…'); return }
    nav(trackPath(m[1], m[2]))
  }

  return (
    <Page>
      <main className="wrap fade-in" style={{ paddingTop: 32, paddingBottom: 96, display: 'flex', flexDirection: 'column', gap: 28, maxWidth: 900 }}>
        <div className="stack" style={{ gap: 10 }}>
          <div className="eyebrow">My orders</div>
          <h1 className="display" style={{ fontSize: 'clamp(36px, 4.5vw, 56px)' }}>Track your clips</h1>
          <p className="lead">Orders you placed on this device show up here automatically. On another device? Paste your tracking link below.</p>
        </div>
        <form className="linkbox" onSubmit={open} style={{ maxWidth: 'none' }}>
          <label htmlFor="lookup"><Icon.Link size={20} color="#5B5B63" /><span className="sr-only">Tracking link</span>
            <input id="lookup" value={lookup} onChange={(e) => { setLookup(e.target.value); setLookupErr('') }} placeholder="Paste your tracking link" />
          </label>
          <button className="btn btn-dark" type="submit">Open order <Icon.Arrow size={16} /></button>
          {lookupErr && <div className="err">{lookupErr}</div>}
        </form>
        {rows === null ? <div style={{ display: 'flex', justifyContent: 'center', padding: 48 }}><Spinner dark /></div> : rows.length === 0 ? (
          <div className="card stack" style={{ padding: 40, gap: 14, alignItems: 'center', textAlign: 'center' }}>
            <span style={{ display: 'inline-flex', width: 56, height: 56, borderRadius: 16, alignItems: 'center', justifyContent: 'center', background: 'var(--bg-2)' }}><Icon.Video size={24} /></span>
            <div style={{ fontWeight: 700, fontSize: 18 }}>No orders on this device yet</div>
            <p className="lead" style={{ fontSize: 15 }}>Send us your first long video and we'll turn it into a week of shorts.</p>
            <Link to="/order" className="btn btn-dark">Start an order <Icon.Arrow size={16} /></Link>
          </div>
        ) : (
          <div className="stack" style={{ gap: 12 }}>
            {rows.map((r) => (
              <div key={r.id} className="card fade-in" style={{ padding: 20, display: 'flex', alignItems: 'center', gap: 16, flexWrap: 'wrap' }}>
                <span style={{ display: 'inline-flex', width: 48, height: 48, borderRadius: 14, alignItems: 'center', justifyContent: 'center', background: 'var(--ink)', flex: 'none' }}><Icon.Video size={22} color="#fff" /></span>
                <div style={{ flex: '1 1 200px', minWidth: 0 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                    <span style={{ fontWeight: 700 }}>Order #{shortId(r.id)}</span>
                    {r.status && r.status !== 'missing' && <Status s={r.status} />}
                    {r.status === 'missing' && <span className="status cancelled">Not found</span>}
                  </div>
                  <div style={{ fontSize: 14, color: 'var(--muted-2)', marginTop: 4 }}>{planById(r.plan).name} plan · {fmtDate(r.created)}{typeof r.clips === 'number' ? ` · ${r.clips} clip${r.clips === 1 ? '' : 's'} delivered` : ''}</div>
                </div>
                <div style={{ display: 'flex', gap: 8 }}>
                  <Link to={trackPath(r.id, r.token)} className="btn btn-dark">View <Icon.Arrow size={16} /></Link>
                  <button className="icon-btn" aria-label="Remove from this device" title="Remove from this device" onClick={() => { forgetOrder(r.id); load(); toast('Removed from this device') }}><Icon.X size={18} color="#5B5B63" /></button>
                </div>
              </div>
            ))}
          </div>
        )}
      </main>
    </Page>
  )
}

export function Contact() {
  useTitle('Contact')
  const [f, setF] = useState({ name: '', email: '', message: '', website: '' })
  const [state, setState] = useState<'idle' | 'sending' | 'sent' | 'error'>('idle')
  const [err, setErr] = useState('')
  const valid = f.name.trim().length > 1 && /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(f.email.trim()) && f.message.trim().length >= 5

  async function send(e: React.FormEvent) {
    e.preventDefault()
    if (!valid) return
    if (f.website) { setState('sent'); return } // honeypot
    if (!backendReady) { setErr('Messaging isn’t connected yet.'); setState('error'); return }
    setState('sending')
    const { error } = await supabase.rpc('send_message', { p_name: f.name.trim(), p_email: f.email.trim(), p_message: f.message.trim() })
    if (error) { setErr(error.message); setState('error') } else setState('sent')
  }

  return (
    <Page>
      <main className="wrap fade-in" style={{ paddingTop: 32, paddingBottom: 96, display: 'flex', flexWrap: 'wrap', gap: 40, alignItems: 'flex-start' }}>
        <div className="stack" style={{ flex: '1 1 320px', gap: 14 }}>
          <div className="eyebrow">Contact</div>
          <h1 className="display" style={{ fontSize: 'clamp(36px, 4.5vw, 56px)' }}>Talk to us</h1>
          <p className="lead">Questions about plans, a custom volume, or an order? Send a message — we reply by email, usually within a working day.</p>
          <ul className="check-list" style={{ marginTop: 8 }}>
            <li><Icon.Check size={18} />Custom plans for 50+ clips a month</li>
            <li><Icon.Check size={18} />Agencies and white-label work</li>
            <li><Icon.Check size={18} />Help with an existing order</li>
          </ul>
        </div>
        <div className="card" style={{ flex: '1 1 440px', padding: 'clamp(24px, 3vw, 36px)' }}>
          {state === 'sent' ? (
            <div className="stack fade-in" style={{ gap: 14, alignItems: 'center', textAlign: 'center', padding: '24px 0' }}>
              <span style={{ display: 'inline-flex', width: 64, height: 64, borderRadius: 999, alignItems: 'center', justifyContent: 'center', background: 'var(--accent)' }}><Icon.Check size={30} width={2.6} /></span>
              <h2 className="display" style={{ fontSize: 30 }}>Message sent</h2>
              <p className="lead" style={{ fontSize: 15 }}>Thanks {f.name.split(' ')[0]} — we'll get back to you at {f.email}.</p>
              <Link to="/" className="btn btn-outline">Back to home</Link>
            </div>
          ) : (
            <form className="stack" style={{ gap: 18 }} onSubmit={send}>
              <div className="field"><label htmlFor="c-name">Name</label><input id="c-name" className="input" autoComplete="name" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} maxLength={120} /></div>
              <div className="field"><label htmlFor="c-email">Email</label><input id="c-email" className="input" type="email" autoComplete="email" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} maxLength={200} /></div>
              <div className="field"><label htmlFor="c-msg">Message</label><textarea id="c-msg" className="textarea" rows={5} value={f.message} onChange={(e) => setF({ ...f, message: e.target.value })} maxLength={4000} /></div>
              <input type="text" tabIndex={-1} autoComplete="off" aria-hidden="true" value={f.website} onChange={(e) => setF({ ...f, website: e.target.value })} style={{ position: 'absolute', left: -9999, width: 1, height: 1 }} />
              {state === 'error' && <div className="notice err" role="alert">{err}</div>}
              <button className="btn btn-dark btn-lg" type="submit" disabled={!valid || state === 'sending'}>{state === 'sending' ? <><Spinner /> Sending…</> : <>Send message <Icon.Arrow size={16} /></>}</button>
            </form>
          )}
        </div>
      </main>
    </Page>
  )
}

export function Terms() {
  useTitle('Terms')
  return (
    <Page>
      <article className="prose fade-in">
        <h1 className="display" style={{ fontSize: 48 }}>Terms of service</h1>
        <p>Last updated {new Date(2026, 10, 27).toLocaleDateString(undefined, { day: 'numeric', month: 'long', year: 'numeric' })}. These terms are a starting template — have them reviewed for your business and jurisdiction.</p>
        <h2>The service</h2>
        <p>Clipweek automatically edits long-form recordings you provide into short-form vertical clips using AI. The number of clips, videos per order and remakes depend on your plan.</p>
        <h2>Your content</h2>
        <p>You keep all rights to the recordings you send and the clips we deliver. You confirm you have the right to share the material with us and to have it edited. We only use your content to deliver your order.</p>
        <h2>Price</h2>
        <p>All plans are currently free of charge. We'll never charge you without asking first. Plan limits apply per calendar month and unused clips don't roll over.</p>
        <h2>Automatic editing</h2>
        <p>Clips are selected and edited by software, not reviewed by a person before delivery. Check every clip before you post it. Each plan includes the free remakes listed on the pricing page.</p>
        <h2>Liability</h2>
        <p>We deliver clips with care but can't guarantee views, reach or results on any platform.</p>
        <h2>Contact</h2>
        <p>Questions about these terms? <Link to="/contact">Contact us</Link>.</p>
      </article>
    </Page>
  )
}

export function Privacy() {
  useTitle('Privacy')
  return (
    <Page>
      <article className="prose fade-in">
        <h1 className="display" style={{ fontSize: 48 }}>Privacy policy</h1>
        <p>This is a plain-language starting template — have it reviewed for your business (e.g. GDPR) before relying on it.</p>
        <h2>What we collect</h2>
        <p>When you order: your name, email, optional channel handle, your notes, your style choices and the videos or links you send. When you contact us: your name, email and message.</p>
        <h2>Why</h2>
        <p>Only to deliver and support your order and to reply to you. We don't sell your data and don't use advertising trackers.</p>
        <h2>Where it's stored</h2>
        <p>Order data and uploaded files are stored with our hosting provider (Supabase, EU region). Files are kept private and are deleted after your order is complete, or on request.</p>
        <h2>Your rights</h2>
        <p>You can ask to see, correct or delete your data at any time via the <Link to="/contact">contact page</Link>.</p>
        <h2>Local storage</h2>
        <p>Your browser remembers your order tracking links so you can find them under “My orders”. No cookies are used for tracking.</p>
      </article>
    </Page>
  )
}

export function NotFound() {
  useTitle('Page not found')
  return (
    <Page>
      <main className="wrap fade-in stack" style={{ alignItems: 'center', textAlign: 'center', gap: 18, padding: '96px 24px' }}>
        <div className="display" style={{ fontSize: 120, color: 'var(--accent)' }}>404</div>
        <h1 className="display" style={{ fontSize: 40 }}>This clip didn't make the cut</h1>
        <p className="lead">The page you're looking for doesn't exist.</p>
        <Link to="/" className="btn btn-dark btn-lg">Back to home <Icon.Arrow size={16} /></Link>
      </main>
    </Page>
  )
}
