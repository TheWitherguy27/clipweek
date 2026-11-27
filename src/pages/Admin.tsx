import { useEffect, useMemo, useRef, useState } from 'react'
import type { Session } from '@supabase/supabase-js'
import { Icon, Logo, Spinner, Status, toast, useTitle } from '../components/ui'
import { LENGTH_LABEL, PLATFORM_LABEL, PLANS, STATUS_LABEL, STYLE_LABEL, planById } from '../config'
import { fmtBytes, fmtDate, shortId, trackUrl } from '../orders'
import { backendReady, supabase } from '../supabase'

const STATUSES = ['new', 'in_progress', 'delivered', 'failed', 'cancelled']

export default function Admin() {
  useTitle('Studio')
  const [session, setSession] = useState<Session | null>(null)
  const [ready, setReady] = useState(false)
  const [role, setRole] = useState<'unknown' | 'admin' | 'none' | 'claimable'>('unknown')

  useEffect(() => {
    if (!backendReady) { setReady(true); return }
    supabase.auth.getSession().then(({ data }) => { setSession(data.session); setReady(true) })
    const { data: sub } = supabase.auth.onAuthStateChange((_e, s) => setSession(s))
    return () => sub.subscription.unsubscribe()
  }, [])

  useEffect(() => {
    if (!session) { setRole('unknown'); return }
    supabase.rpc('admin_status').then(({ data }) => setRole((data as any) || 'none'))
  }, [session?.user?.id])

  if (!ready) return <Center><Spinner dark /></Center>
  if (!backendReady) return <Center><div className="notice err">Backend not configured.</div></Center>
  if (!session) return <SignIn />
  if (role === 'unknown') return <Center><Spinner dark /></Center>
  if (role !== 'admin') return <NotAdmin email={session.user.email || ''} claimable={role === 'claimable'} onClaimed={() => setRole('admin')} />
  return <Dashboard email={session.user.email || ''} />
}

function Center({ children }: { children: React.ReactNode }) {
  return <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 24 }}>{children}</div>
}

function SignIn() {
  const [email, setEmail] = useState('')
  const [state, setState] = useState<'idle' | 'sending' | 'sent' | 'error'>('idle')
  const [err, setErr] = useState('')
  async function send(e: React.FormEvent) {
    e.preventDefault()
    setState('sending')
    const redirect = `${window.location.origin}${import.meta.env.BASE_URL}admin`
    const { error } = await supabase.auth.signInWithOtp({ email: email.trim(), options: { emailRedirectTo: redirect } })
    if (error) { setErr(error.message); setState('error') } else setState('sent')
  }
  return (
    <Center>
      <div className="card stack fade-in" style={{ width: '100%', maxWidth: 440, padding: 36, gap: 22, borderRadius: 28 }}>
        <Logo />
        <div className="stack" style={{ gap: 8 }}>
          <h1 className="display" style={{ fontSize: 34 }}>Studio sign in</h1>
          <p className="lead" style={{ fontSize: 15 }}>For the Clipweek team. We'll email you a one-click sign-in link.</p>
        </div>
        {state === 'sent' ? (
          <div className="notice ok"><Icon.Mail size={20} /><span>Check <b>{email}</b> for your sign-in link. Open it in this browser.</span></div>
        ) : (
          <form className="stack" style={{ gap: 14 }} onSubmit={send}>
            <div className="field"><label htmlFor="a-email">Email</label><input id="a-email" className="input" type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} /></div>
            {state === 'error' && <div className="notice err">{err}</div>}
            <button className="btn btn-dark btn-lg" disabled={state === 'sending' || !email}>{state === 'sending' ? <Spinner /> : <Icon.Mail size={18} />}Email me a link</button>
          </form>
        )}
      </div>
    </Center>
  )
}

function NotAdmin({ email, claimable, onClaimed }: { email: string; claimable: boolean; onClaimed: () => void }) {
  const [code, setCode] = useState('')
  const [err, setErr] = useState('')
  async function claim(e: React.FormEvent) {
    e.preventDefault()
    const { data, error } = await supabase.rpc('claim_admin', { p_code: code.trim() })
    if (error || !data) setErr(error?.message || 'That setup code is not valid.')
    else { toast('You are now the studio admin'); onClaimed() }
  }
  return (
    <Center>
      <div className="card stack fade-in" style={{ width: '100%', maxWidth: 460, padding: 36, gap: 18, borderRadius: 28 }}>
        <Logo />
        <h1 className="display" style={{ fontSize: 30 }}>{claimable ? 'Set up your studio' : 'No access'}</h1>
        <p className="lead" style={{ fontSize: 15 }}>Signed in as <b>{email}</b>. {claimable ? 'Enter the one-time setup code to become the admin.' : 'This account isn’t a studio admin.'}</p>
        {claimable && (
          <form className="stack" style={{ gap: 12 }} onSubmit={claim}>
            <div className="field"><label htmlFor="code">Setup code</label><input id="code" className="input" value={code} onChange={(e) => { setCode(e.target.value); setErr('') }} autoComplete="off" /></div>
            {err && <p className="error-text">{err}</p>}
            <button className="btn btn-dark" disabled={!code}>Claim admin</button>
          </form>
        )}
        <button className="btn btn-ghost" onClick={() => supabase.auth.signOut()}><Icon.Logout size={16} />Sign out</button>
      </div>
    </Center>
  )
}

function Dashboard({ email }: { email: string }) {
  const [tab, setTab] = useState<'orders' | 'messages'>('orders')
  const [orders, setOrders] = useState<any[] | null>(null)
  const [messages, setMessages] = useState<any[]>([])
  const [filter, setFilter] = useState('open')
  const [q, setQ] = useState('')
  const [sel, setSel] = useState<string | null>(null)

  async function load() {
    const [o, m] = await Promise.all([
      supabase.from('orders').select('*, order_videos(count), deliveries(count), revisions(count)').order('created_at', { ascending: false }),
      supabase.from('messages').select('*').order('created_at', { ascending: false }),
    ])
    if (o.error) toast(o.error.message)
    setOrders(o.data || [])
    setMessages(m.data || [])
  }
  useEffect(() => {
    load()
    const ch = supabase.channel('studio')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'orders' }, () => load())
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'messages' }, () => load())
      .subscribe()
    return () => { supabase.removeChannel(ch) }
  }, [])

  const stats = useMemo(() => {
    const all = orders || []
    const open = all.filter((o) => ['new', 'awaiting_payment', 'in_progress'].includes(o.status)).length
    const clips = all.reduce((s, o) => s + (o.deliveries?.[0]?.count || 0), 0)
    return { total: all.length, open, delivered: all.filter((o) => o.status === 'delivered').length, clips, unread: messages.filter((m) => !m.handled).length }
  }, [orders, messages])

  const shown = (orders || []).filter((o) => {
    if (filter === 'open' && !['new', 'awaiting_payment', 'in_progress'].includes(o.status)) return false
    if (filter !== 'open' && filter !== 'all' && o.status !== filter) return false
    if (q) { const s = q.toLowerCase(); return [o.name, o.email, o.handle, o.id].some((x) => (x || '').toLowerCase().includes(s)) }
    return true
  })

  return (
    <div style={{ minHeight: '100vh' }}>
      <header className="nav scrolled">
        <div className="nav-inner">
          <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}><Logo /><span className="status cancelled" style={{ fontSize: 12 }}>Studio</span></div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <span style={{ fontSize: 14, color: 'var(--muted-2)' }} className="hide-sm">{email}</span>
            <button className="btn btn-ghost" style={{ minHeight: 40, padding: '8px 14px' }} onClick={() => supabase.auth.signOut()}><Icon.Logout size={16} />Sign out</button>
          </div>
        </div>
      </header>
      <main className="wrap fade-in" style={{ paddingTop: 24, paddingBottom: 80, display: 'flex', flexDirection: 'column', gap: 24 }}>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 14 }}>
          {[['Open orders', stats.open], ['Delivered', stats.delivered], ['All orders', stats.total], ['Clips delivered', stats.clips]].map(([k, v], i) => (
            <div key={k as string} className={i === 0 ? 'card-dark' : 'card'} style={{ padding: 22, borderRadius: 22 }}>
              <div style={{ fontSize: 13, fontWeight: 600, color: i === 0 ? '#B4B4BC' : 'var(--muted-2)' }}>{k}</div>
              <div style={{ fontFamily: 'var(--display)', fontWeight: 800, fontSize: 40, letterSpacing: '-0.03em', marginTop: 6 }}>{v}</div>
            </div>
          ))}
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
          <div role="tablist" className="seg">
            <button role="tab" aria-selected={tab === 'orders'} onClick={() => setTab('orders')}>Orders</button>
            <button role="tab" aria-selected={tab === 'messages'} onClick={() => setTab('messages')}>Messages{stats.unread ? ` (${stats.unread})` : ''}</button>
          </div>
          {tab === 'orders' && (
            <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
              <select className="select" style={{ width: 'auto', minHeight: 44 }} value={filter} onChange={(e) => setFilter(e.target.value)} aria-label="Filter by status">
                <option value="open">Open</option><option value="all">All</option>
                {STATUSES.map((s) => <option key={s} value={s}>{STATUS_LABEL[s]}</option>)}
              </select>
              <input className="input" style={{ width: 240, minHeight: 44 }} placeholder="Search name, email, #id" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search orders" />
              <button className="icon-btn" style={{ border: '1px solid var(--line)', background: '#fff' }} onClick={load} aria-label="Refresh"><Icon.Refresh size={16} /></button>
            </div>
          )}
        </div>

        {tab === 'orders' ? (
          orders === null ? <div style={{ display: 'flex', justifyContent: 'center', padding: 48 }}><Spinner dark /></div> : (
            <div className="table-wrap">
              <table className="t">
                <thead><tr><th>Order</th><th>Customer</th><th>Plan</th><th>Videos</th><th>Clips</th><th>Status</th><th>Placed</th></tr></thead>
                <tbody>
                  {shown.length === 0 && <tr><td colSpan={7} style={{ textAlign: 'center', padding: 40, color: 'var(--muted-2)' }}>No orders here yet.</td></tr>}
                  {shown.map((o) => (
                    <tr key={o.id} className="clickable" onClick={() => setSel(o.id)} tabIndex={0} onKeyDown={(e) => { if (e.key === 'Enter') setSel(o.id) }}>
                      <td style={{ fontWeight: 700, fontFamily: 'ui-monospace, monospace' }}>#{shortId(o.id)}{o.revisions?.[0]?.count ? <span className="status awaiting_payment" style={{ marginLeft: 8 }}>{o.revisions[0].count} rev</span> : null}</td>
                      <td><div style={{ fontWeight: 600 }}>{o.name}</div><div style={{ color: 'var(--muted-2)', fontSize: 13 }}>{o.email}</div></td>
                      <td>{planById(o.plan).name}</td>
                      <td>{o.order_videos?.[0]?.count ?? 0}</td>
                      <td>{o.deliveries?.[0]?.count ?? 0}/{planById(o.plan).clips}</td>
                      <td><Status s={o.status} /></td>
                      <td style={{ whiteSpace: 'nowrap', color: 'var(--muted-2)' }}>{fmtDate(o.created_at)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )
        ) : (
          <div className="stack" style={{ gap: 12 }}>
            {messages.length === 0 && <div className="card" style={{ padding: 40, textAlign: 'center', color: 'var(--muted-2)' }}>No messages yet.</div>}
            {messages.map((m) => (
              <div key={m.id} className="card" style={{ padding: 20, display: 'flex', gap: 16, alignItems: 'flex-start', opacity: m.handled ? 0.6 : 1 }}>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'baseline' }}><b>{m.name}</b><a href={`mailto:${m.email}`}>{m.email}</a><span style={{ fontSize: 13, color: 'var(--muted-2)' }}>{fmtDate(m.created_at)}</span></div>
                  <p style={{ margin: '8px 0 0', whiteSpace: 'pre-wrap', lineHeight: 1.55, color: 'var(--muted)' }}>{m.message}</p>
                </div>
                <div style={{ display: 'flex', gap: 8, flex: 'none' }}>
                  <a className="btn btn-ghost" style={{ minHeight: 40, padding: '8px 14px' }} href={`mailto:${m.email}?subject=${encodeURIComponent('Re: your message to Clipweek')}`}>Reply</a>
                  <button className="btn btn-ghost" style={{ minHeight: 40, padding: '8px 14px' }} onClick={async () => { await supabase.from('messages').update({ handled: !m.handled }).eq('id', m.id); load() }}>{m.handled ? 'Reopen' : 'Done'}</button>
                </div>
              </div>
            ))}
          </div>
        )}
      </main>
      {sel && <OrderDrawer id={sel} onClose={() => setSel(null)} onChanged={load} />}
    </div>
  )
}

function OrderDrawer({ id, onClose, onChanged }: { id: string; onClose: () => void; onChanged: () => void }) {
  const [o, setO] = useState<any>(null)
  const [busy, setBusy] = useState(false)
  const [d, setD] = useState({ title: '', url: '', platform: 'TikTok', caption: '' })
  const [upPct, setUpPct] = useState<number | null>(null)
  const fileRef = useRef<HTMLInputElement>(null)

  async function load() {
    const { data, error } = await supabase.from('orders').select('*, order_videos(*), deliveries(*), revisions(*)').eq('id', id).single()
    if (error) toast(error.message)
    setO(data)
  }
  useEffect(() => { load() }, [id])
  useEffect(() => { const k = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }; window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k) }, [])

  async function update(patch: any) {
    setBusy(true)
    const { error } = await supabase.from('orders').update(patch).eq('id', id)
    setBusy(false)
    if (error) return toast(error.message)
    toast('Saved'); load(); onChanged()
  }
  async function openFile(path: string) {
    const { data, error } = await supabase.storage.from('uploads').createSignedUrl(path, 3600, { download: true })
    if (error) return toast(error.message)
    window.open(data.signedUrl, '_blank')
  }
  async function addDelivery(e: React.FormEvent) {
    e.preventDefault()
    if (!d.title || !d.url) return
    const { error } = await supabase.from('deliveries').insert({ order_id: id, ...d })
    if (error) return toast(error.message)
    setD({ title: '', url: '', platform: d.platform, caption: '' })
    toast('Clip added — the customer can see it now'); load(); onChanged()
  }
  async function uploadClip(file: File) {
    if (file.size > 50 * 1024 * 1024) return toast('Max 50 MB per clip on the free plan')
    setUpPct(5)
    const path = `${id}/${Date.now()}-${file.name.replace(/[^\w.\-]+/g, '_')}`
    const tick = setInterval(() => setUpPct((p) => (p && p < 90 ? p + 5 : p)), 400)
    const { error } = await supabase.storage.from('deliveries').upload(path, file, { contentType: file.type })
    clearInterval(tick); setUpPct(null)
    if (error) return toast(error.message)
    const { data } = supabase.storage.from('deliveries').getPublicUrl(path)
    setD((x) => ({ ...x, url: data.publicUrl, title: x.title || file.name.replace(/\.[^.]+$/, '') }))
    toast('Uploaded — add a title and save')
  }
  async function removeDelivery(did: string) {
    if (!confirm('Remove this clip from the order?')) return
    await supabase.from('deliveries').delete().eq('id', did); load(); onChanged()
  }
  async function toggleRevision(r: any) {
    await supabase.from('revisions').update({ resolved: !r.resolved }).eq('id', r.id); load(); onChanged()
  }

  return (
    <div className="modal-back" onClick={(e) => { if (e.target === e.currentTarget) onClose() }}>
      <div className="modal stack" role="dialog" aria-modal="true" aria-label="Order details" style={{ maxWidth: 820, gap: 22 }}>
        {!o ? <div style={{ display: 'flex', justifyContent: 'center', padding: 48 }}><Spinner dark /></div> : (
          <>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12 }}>
              <div className="stack" style={{ gap: 6 }}>
                <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}><span className="eyebrow">Order #{shortId(o.id)}</span><Status s={o.status} /></div>
                <h2 className="display" style={{ fontSize: 30 }}>{o.name}</h2>
                <div style={{ fontSize: 14, color: 'var(--muted-2)' }}><a href={`mailto:${o.email}`}>{o.email}</a>{o.handle ? ` · ${o.handle}` : ''} · {fmtDate(o.created_at)}</div>
              </div>
              <button className="icon-btn" onClick={onClose} aria-label="Close"><Icon.X size={20} /></button>
            </div>

            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, alignItems: 'center' }}>
              <select className="select" style={{ width: 'auto', minHeight: 44 }} value={o.status} disabled={busy} onChange={(e) => update({ status: e.target.value })} aria-label="Status">
                {STATUSES.map((s) => <option key={s} value={s}>{STATUS_LABEL[s]}</option>)}
              </select>
              <select className="select" style={{ width: 'auto', minHeight: 44 }} value={o.plan} disabled={busy} onChange={(e) => update({ plan: e.target.value })} aria-label="Plan">
                {PLANS.map((p) => <option key={p.id} value={p.id}>{p.name} · {p.clips} clips</option>)}
              </select>
              <button className="btn btn-ghost" style={{ minHeight: 44 }} onClick={() => { navigator.clipboard.writeText(trackUrl(o.id, o.token)); toast('Customer tracking link copied') }}><Icon.Copy size={16} />Customer link</button>
              <a className="btn btn-ghost" style={{ minHeight: 44 }} href={`mailto:${o.email}?subject=${encodeURIComponent(`Your Clipweek order #${shortId(o.id)}`)}&body=${encodeURIComponent(`Hi ${o.name.split(' ')[0]},\n\nTrack your order and download your clips here:\n${trackUrl(o.id, o.token)}\n\n— Clipweek`)}`}><Icon.Mail size={16} />Email customer</a>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: 14 }}>
              <div className="card stack" style={{ padding: 18, gap: 10, borderRadius: 18 }}>
                <div className="label">Brief</div>
                <div style={{ fontSize: 14, lineHeight: 1.7 }}>
                  <div><b>Plan:</b> {planById(o.plan).name} — {planById(o.plan).clips} clips, {planById(o.plan).speed.toLowerCase()}</div>
                  <div><b>Platforms:</b> {(o.platforms || []).map((x: string) => PLATFORM_LABEL[x]).join(', ')}</div>
                  <div><b>Captions:</b> {STYLE_LABEL[o.caption_style]} · <b>Length:</b> {LENGTH_LABEL[o.clip_length]}</div>
                </div>
                {o.notes && <div className="notice" style={{ fontSize: 13, whiteSpace: 'pre-wrap' }}>{o.notes}</div>}
              </div>
              <div className="card stack" style={{ padding: 18, gap: 10, borderRadius: 18 }}>
                <div className="label">Source videos ({o.order_videos.length})</div>
                {o.order_videos.map((v: any) => (
                  <div key={v.id} style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: 14 }}>
                    {v.kind === 'link' ? <Icon.Link size={16} /> : <Icon.Video size={16} />}
                    <span style={{ flex: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{v.kind === 'link' ? v.url : `${v.file_name}${v.size_bytes ? ` · ${fmtBytes(v.size_bytes)}` : ''}${v.duration ? ` · ${v.duration}` : ''}`}</span>
                    {v.kind === 'link'
                      ? <a className="icon-btn" href={v.url} target="_blank" rel="noreferrer" aria-label="Open link"><Icon.External size={16} /></a>
                      : <button className="icon-btn" onClick={() => openFile(v.storage_path)} aria-label="Download file"><Icon.Download size={16} /></button>}
                  </div>
                ))}
              </div>
            </div>

            {o.revisions.length > 0 && (
              <div className="stack" style={{ gap: 8 }}>
                <div className="label">Change requests</div>
                {o.revisions.map((r: any) => (
                  <div key={r.id} className="notice" style={{ alignItems: 'center', background: r.resolved ? 'var(--bg)' : '#fff7e6' }}>
                    <span style={{ flex: 1 }}>{r.delivery_id ? <b>{o.deliveries.find((x: any) => x.id === r.delivery_id)?.title || 'Clip'}: </b> : null}{r.message}</span>
                    <button className="btn btn-ghost" style={{ minHeight: 36, padding: '6px 12px', fontSize: 13 }} onClick={() => toggleRevision(r)}>{r.resolved ? 'Reopen' : 'Mark done'}</button>
                  </div>
                ))}
              </div>
            )}

            <div className="stack" style={{ gap: 12 }}>
              <div className="label">Delivered clips ({o.deliveries.length}/{planById(o.plan).clips})</div>
              {o.deliveries.map((x: any) => (
                <div key={x.id} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '10px 12px', border: '1px solid var(--line)', borderRadius: 14, fontSize: 14 }}>
                  <Icon.Video size={16} />
                  <span style={{ fontWeight: 600 }}>{x.title}</span>
                  <span style={{ color: 'var(--muted-2)' }}>{x.platform}</span>
                  <a href={x.url} target="_blank" rel="noreferrer" style={{ marginLeft: 'auto' }} className="icon-btn" aria-label="Open clip"><Icon.External size={16} /></a>
                  <button className="icon-btn" onClick={() => removeDelivery(x.id)} aria-label="Remove clip"><Icon.X size={16} /></button>
                </div>
              ))}
              <form onSubmit={addDelivery} className="card stack" style={{ padding: 16, gap: 12, borderRadius: 18, background: 'var(--bg-3)' }}>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 10 }}>
                  <input className="input" placeholder="Clip title" value={d.title} onChange={(e) => setD({ ...d, title: e.target.value })} aria-label="Clip title" />
                  <select className="select" value={d.platform} onChange={(e) => setD({ ...d, platform: e.target.value })} aria-label="Platform">
                    <option>TikTok</option><option>Reels</option><option>Shorts</option><option>All platforms</option>
                  </select>
                </div>
                <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                  <input className="input" style={{ flex: '1 1 260px', width: 'auto' }} placeholder="Clip URL (Drive/Dropbox link) — or upload →" value={d.url} onChange={(e) => setD({ ...d, url: e.target.value })} aria-label="Clip URL" />
                  <input ref={fileRef} type="file" accept="video/*" hidden onChange={(e) => { const f = e.target.files?.[0]; if (f) uploadClip(f); e.target.value = '' }} />
                  <button type="button" className="btn btn-ghost" style={{ minHeight: 52 }} onClick={() => fileRef.current?.click()} disabled={upPct !== null}>{upPct !== null ? <><Spinner dark /> {upPct}%</> : <><Icon.Upload size={16} />Upload</>}</button>
                </div>
                <textarea className="textarea" rows={2} placeholder="Suggested caption / description (optional)" value={d.caption} onChange={(e) => setD({ ...d, caption: e.target.value })} aria-label="Caption" />
                <button className="btn btn-dark" disabled={!d.title || !d.url}>Add clip to order</button>
              </form>
            </div>
          </>
        )}
      </div>
    </div>
  )
}
