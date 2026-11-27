import { useEffect, useRef, useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { Footer, Icon, Nav, Spinner, Status, toast, useTitle } from '../components/ui'
import { LENGTH_LABEL, PLATFORM_LABEL, STYLE_LABEL, planById } from '../config'
import { fmtDate, saveOrder, shortId, trackUrl } from '../orders'
import { backendReady, supabase } from '../supabase'

const FLOW = ['new', 'in_progress', 'delivered']
const WORKING = ['new', 'in_progress']

function elapsed(fromIso: string, now: number) {
  const s = Math.max(0, Math.round((now - new Date(fromIso).getTime()) / 1000))
  return s < 60 ? `${s}s` : `${Math.floor(s / 60)}m ${String(s % 60).padStart(2, '0')}s`
}

export default function Track() {
  const { id = '' } = useParams()
  const [sp] = useSearchParams()
  const token = sp.get('t') || ''
  useTitle(`Order #${shortId(id)}`)
  const [data, setData] = useState<any>(null)
  const [err, setErr] = useState('')
  const [loading, setLoading] = useState(true)
  const [now, setNow] = useState(Date.now())
  const [remake, setRemake] = useState<{ open: boolean; style: string; length: string; sending: boolean }>({ open: false, style: 'bold', length: 'auto', sending: false })
  const prevStatus = useRef<string | null>(null)

  async function load() {
    if (!backendReady) { setErr('The order system isn’t connected yet.'); setLoading(false); return }
    const { data, error } = await supabase.rpc('get_order', { p_id: id, p_token: token })
    if (error || !data) setErr('We couldn’t find this order. Check that you opened the full link.')
    else {
      if (prevStatus.current && prevStatus.current !== 'delivered' && data.order.status === 'delivered') toast('Your clips are ready')
      prevStatus.current = data.order.status
      setData(data)
      saveOrder({ id, token, plan: data.order.plan, created: data.order.created_at })
    }
    setLoading(false)
  }
  useEffect(() => { load() }, [id, token])

  // Live updates while the AI is editing: poll every 5 seconds, tick the timer every second.
  const working = data && WORKING.includes(data.order.status)
  useEffect(() => {
    if (!working) return
    const poll = setInterval(load, 5000)
    const tick = setInterval(() => setNow(Date.now()), 1000)
    return () => { clearInterval(poll); clearInterval(tick) }
  }, [working])

  async function sendRemake() {
    setRemake({ ...remake, sending: true })
    const { error } = await supabase.rpc('remake_order', { p_id: id, p_token: token, p_style: remake.style, p_length: remake.length })
    if (error) { toast(error.message); setRemake({ ...remake, sending: false }); return }
    toast('Remaking your clips — this takes a few minutes')
    setRemake({ ...remake, open: false, sending: false })
    load()
  }

  if (loading) return <Shell><div style={{ display: 'flex', justifyContent: 'center', padding: 120 }}><Spinner dark /></div></Shell>
  if (err) return (
    <Shell>
      <div className="card stack fade-in" style={{ maxWidth: 560, margin: '40px auto', padding: 40, gap: 16, textAlign: 'center', alignItems: 'center' }}>
        <h1 className="display" style={{ fontSize: 36 }}>Order not found</h1>
        <p className="lead">{err}</p>
        <Link to="/orders" className="btn btn-dark">Go to My orders</Link>
      </div>
    </Shell>
  )

  const o = data.order
  const plan = planById(o.plan)
  const stage = FLOW.indexOf(o.status)
  const deliveries = data.deliveries || []
  const videos = data.videos || []
  const remakesLeft = Math.max(0, plan.remakes - (o.remakes || 0))
  const canRemake = !WORKING.includes(o.status) && o.status !== 'cancelled' && remakesLeft > 0
  const openRemake = () => setRemake({ open: true, style: o.caption_style, length: o.clip_length, sending: false })
  const heading = o.status === 'delivered' ? 'Your clips are ready'
    : o.status === 'failed' ? 'We couldn’t edit this video'
    : o.status === 'cancelled' ? 'This order was cancelled'
    : o.status === 'in_progress' ? 'Our AI is editing your clips'
    : 'Your video is next in line'

  return (
    <Shell>
      <main className="wrap fade-in" style={{ paddingTop: 24, paddingBottom: 96, display: 'flex', flexDirection: 'column', gap: 24 }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'flex-end', gap: 16 }}>
          <div className="stack" style={{ gap: 10 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
              <span className="eyebrow" style={{ margin: 0 }}>Order #{shortId(o.id)}</span>
              <Status s={o.status} />
            </div>
            <h1 className="display" style={{ fontSize: 'clamp(32px, 4vw, 52px)' }}>{heading}</h1>
            <p className="lead" style={{ fontSize: 16 }}>Placed {fmtDate(o.created_at)} · free {plan.name} plan · {plan.clips} clips per video</p>
          </div>
          <div style={{ display: 'flex', gap: 10 }}>
            <button className="btn btn-ghost" onClick={() => { navigator.clipboard.writeText(trackUrl(id, token)); toast('Link copied') }}><Icon.Copy size={16} />Copy link</button>
            {canRemake && <button className="btn btn-dark" onClick={openRemake}><Icon.Refresh size={16} />Remake clips</button>}
          </div>
        </div>

        {stage >= 0 && (
          <div className="card" style={{ padding: 24 }}>
            <ol style={{ margin: 0, padding: 0, listStyle: 'none', display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: 16 }}>
              {[['Received', 'Your video is in'], ['AI editing', 'Finding & cutting the best moments'], ['Ready', 'Download & post']].map(([t, d], i) => {
                const reached = i < stage || (i === stage && o.status === 'delivered') || (i === 0)
                const active = i === stage && o.status !== 'delivered' && i > 0
                return (
                  <li key={t} style={{ display: 'flex', gap: 12, alignItems: 'flex-start' }}>
                    <span style={{ display: 'inline-flex', width: 32, height: 32, flex: 'none', borderRadius: 999, alignItems: 'center', justifyContent: 'center', background: reached ? 'var(--accent)' : active ? 'var(--ink)' : 'var(--bg-2)', color: active ? '#fff' : 'var(--ink)', fontWeight: 700, fontSize: 14, transition: 'background .3s' }}>
                      {reached ? <Icon.Check size={16} width={3} /> : active ? <span className="spinner" style={{ width: 14, height: 14 }} /> : i + 1}
                    </span>
                    <span><span style={{ display: 'block', fontWeight: 700 }}>{t}</span><span style={{ fontSize: 14, color: 'var(--muted-2)' }}>{d}</span></span>
                  </li>
                )
              })}
            </ol>
          </div>
        )}

        {o.status === 'failed' && (
          <div className="notice err" role="alert" style={{ alignItems: 'center', flexWrap: 'wrap' }}>
            <span style={{ flex: '1 1 280px' }}><b>Something went wrong:</b> {o.error || 'the video could not be processed.'} Make sure links are public (anyone with the link can view) and the video has speech.</span>
            {remakesLeft > 0 && <button className="btn btn-dark" onClick={openRemake}>Try again</button>}
          </div>
        )}

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 24, alignItems: 'flex-start' }}>
          <section className="card stack" style={{ flex: '999 1 520px', minWidth: 0, padding: 28, gap: 20 }} aria-labelledby="clips-h">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
              <h2 id="clips-h" style={{ margin: 0, fontFamily: 'var(--display)', fontSize: 24, letterSpacing: '-0.02em' }}>Your clips{deliveries.length ? ` (${deliveries.length})` : ''}</h2>
              {o.status === 'delivered' && <span className="help">{remakesLeft > 0 ? `${remakesLeft} free remake${remakesLeft === 1 ? '' : 's'} left` : 'No remakes left on this plan'}</span>}
            </div>
            {deliveries.length === 0 ? (
              <div aria-live="polite" style={{ padding: '44px 20px', borderRadius: 18, background: 'var(--bg-3)', border: '1px dashed var(--line-2)', textAlign: 'center', color: 'var(--muted)' }}>
                <div style={{ display: 'inline-flex', width: 56, height: 56, borderRadius: 16, alignItems: 'center', justifyContent: 'center', background: working ? 'var(--ink)' : '#fff', border: '1px solid var(--line)', marginBottom: 14 }}>
                  {working ? <span className="spinner" /> : <Icon.Scissors size={22} />}
                </div>
                <div style={{ fontWeight: 700, color: 'var(--ink)', fontSize: 17 }}>
                  {o.status === 'in_progress' ? 'Editing now…' : o.status === 'new' ? 'Starting in a few seconds…' : 'No clips'}
                </div>
                {working && (
                  <div style={{ fontSize: 14, marginTop: 6, lineHeight: 1.6 }}>
                    Transcribing, picking the best moments and burning in captions.<br />
                    Usually done in under 5 minutes · {elapsed(o.updated_at || o.created_at, now)} so far · this page updates by itself
                  </div>
                )}
              </div>
            ) : (
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(200px, 1fr))', gap: 14 }}>
                {deliveries.map((d: any, i: number) => (
                  <div key={d.id} className="stack fade-in" style={{ gap: 10, border: '1px solid var(--line)', borderRadius: 18, padding: 12, animationDelay: `${i * 60}ms` }}>
                    {/\.(mp4|mov|webm)(\?|$)/i.test(d.url) ? (
                      <video src={d.url} controls playsInline preload="metadata" style={{ width: '100%', aspectRatio: '9/16', objectFit: 'cover', borderRadius: 12, background: '#111' }} />
                    ) : (
                      <div style={{ aspectRatio: '9/16', borderRadius: 12, background: '#1E1E23', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#fff' }}><Icon.Video size={32} color="#fff" /></div>
                    )}
                    <div style={{ fontWeight: 700, fontSize: 15 }}>{d.title}</div>
                    {d.platform && <div style={{ fontSize: 13, color: 'var(--muted-2)' }}>{d.platform}</div>}
                    {d.caption && <div style={{ fontSize: 13, color: 'var(--muted)', lineHeight: 1.5 }}>{d.caption}</div>}
                    <div style={{ display: 'flex', gap: 8 }}>
                      <a className="btn btn-dark" style={{ flex: 1, minHeight: 44, padding: '8px 12px', fontSize: 14 }} href={`${d.url}?download=clipweek-${i + 1}.mp4`} download><Icon.Download size={16} />Download</a>
                      {d.caption && <button className="icon-btn" style={{ border: '1px solid var(--line)' }} aria-label="Copy caption" onClick={() => { navigator.clipboard.writeText(d.caption); toast('Caption copied') }}><Icon.Copy size={16} /></button>}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          <aside className="stack" style={{ flex: '1 1 300px', minWidth: 0, gap: 16 }}>
            <div className="card-dark stack" style={{ padding: 24, gap: 14 }}>
              <span style={{ fontSize: 14, fontWeight: 600, color: '#B4B4BC', textTransform: 'uppercase', letterSpacing: '.08em' }}>Order details</span>
              <dl style={{ margin: 0, display: 'flex', flexDirection: 'column', gap: 10, fontSize: 14 }}>
                {[['Plan', `${plan.name} · Free`], ['Platforms', (o.platforms || []).map((x: string) => PLATFORM_LABEL[x]).join(', ')], ['Caption style', STYLE_LABEL[o.caption_style]], ['Clip length', LENGTH_LABEL[o.clip_length]], ['Edited by', 'Clipweek AI']].map(([k, v]) => (
                  <div key={k} style={{ display: 'flex', justifyContent: 'space-between', gap: 12 }}><dt style={{ color: '#B4B4BC' }}>{k}</dt><dd style={{ margin: 0, fontWeight: 600, textAlign: 'right', wordBreak: 'break-word' }}>{v}</dd></div>
                ))}
              </dl>
            </div>
            <div className="card stack" style={{ padding: 24, gap: 12 }}>
              <div style={{ fontWeight: 700 }}>Source videos ({videos.length})</div>
              {videos.map((v: any) => (
                <div key={v.id} style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: 14 }}>
                  {v.kind === 'link' ? <Icon.Link size={16} /> : <Icon.Video size={16} />}
                  <span style={{ flex: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{v.kind === 'link' ? v.url : v.file_name}</span>
                </div>
              ))}
            </div>
            <p className="help" style={{ textAlign: 'center' }}>Questions? <Link to="/contact">Message us</Link> and mention #{shortId(o.id)}.</p>
          </aside>
        </div>
      </main>

      {remake.open && (
        <div className="modal-back" onClick={(e) => { if (e.target === e.currentTarget) setRemake({ ...remake, open: false }) }}>
          <div className="modal stack" role="dialog" aria-modal="true" aria-labelledby="rm-h" style={{ gap: 20 }}>
            <div className="stack" style={{ gap: 6 }}>
              <h2 id="rm-h" className="display" style={{ fontSize: 30 }}>Remake your clips</h2>
              <p className="lead" style={{ fontSize: 15 }}>Pick a new look. Our AI re-cuts everything in a few minutes. {remakesLeft} free remake{remakesLeft === 1 ? '' : 's'} left.</p>
            </div>
            <fieldset style={{ margin: 0, padding: 0, border: 0 }}>
              <legend className="label" style={{ padding: 0, marginBottom: 10 }}>Caption style</legend>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                {Object.entries(STYLE_LABEL).map(([k, v]) => <button key={k} type="button" className="chip sq" aria-pressed={remake.style === k} onClick={() => setRemake({ ...remake, style: k })}>{v}</button>)}
              </div>
            </fieldset>
            <fieldset style={{ margin: 0, padding: 0, border: 0 }}>
              <legend className="label" style={{ padding: 0, marginBottom: 10 }}>Clip length</legend>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                {Object.entries(LENGTH_LABEL).map(([k, v]) => <button key={k} type="button" className="chip sq" aria-pressed={remake.length === k} onClick={() => setRemake({ ...remake, length: k })}>{v}</button>)}
              </div>
            </fieldset>
            <p className="help">Your current clips will be replaced by the new ones.</p>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
              <button className="btn btn-ghost" onClick={() => setRemake({ ...remake, open: false })}>Cancel</button>
              <button className="btn btn-dark" disabled={remake.sending} onClick={sendRemake}>{remake.sending ? <Spinner /> : <Icon.Refresh size={16} />}Remake clips</button>
            </div>
          </div>
        </div>
      )}
    </Shell>
  )
}

function Shell({ children }: { children: React.ReactNode }) {
  return <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column' }}><Nav /><div style={{ flex: 1 }}>{children}</div><Footer /></div>
}
