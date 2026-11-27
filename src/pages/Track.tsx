import { useEffect, useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { Footer, Icon, Nav, Spinner, Status, toast, useTitle } from '../components/ui'
import { LENGTH_LABEL, PLATFORM_LABEL, STYLE_LABEL, planById } from '../config'
import { fmtDate, saveOrder, shortId, trackUrl } from '../orders'
import { backendReady, supabase } from '../supabase'

const FLOW = ['new', 'in_progress', 'delivered']

export default function Track() {
  const { id = '' } = useParams()
  const [sp] = useSearchParams()
  const token = sp.get('t') || ''
  useTitle(`Order #${shortId(id)}`)
  const [data, setData] = useState<any>(null)
  const [err, setErr] = useState('')
  const [loading, setLoading] = useState(true)
  const [rev, setRev] = useState<{ open: boolean; delivery?: string; msg: string; sending: boolean }>({ open: false, msg: '', sending: false })

  async function load() {
    if (!backendReady) { setErr('The order system isn’t connected yet.'); setLoading(false); return }
    const { data, error } = await supabase.rpc('get_order', { p_id: id, p_token: token })
    if (error || !data) setErr('We couldn’t find this order. Check that you opened the full tracking link.')
    else {
      setData(data)
      saveOrder({ id, token, plan: data.order.plan, created: data.order.created_at })
    }
    setLoading(false)
  }
  useEffect(() => { load() }, [id, token])

  async function sendRevision() {
    if (rev.msg.trim().length < 3) return
    setRev({ ...rev, sending: true })
    const { error } = await supabase.rpc('request_revision', { p_id: id, p_token: token, p_message: rev.msg.trim(), p_delivery: rev.delivery || null })
    if (error) { toast(error.message); setRev({ ...rev, sending: false }); return }
    toast('Revision request sent to your editor')
    setRev({ open: false, msg: '', sending: false })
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
  const stage = o.status === 'cancelled' ? -1 : FLOW.indexOf(o.status)
  const deliveries = data.deliveries || []
  const videos = data.videos || []
  const revisions = data.revisions || []

  return (
    <Shell>
      <main className="wrap fade-in" style={{ paddingTop: 24, paddingBottom: 96, display: 'flex', flexDirection: 'column', gap: 24 }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'flex-end', gap: 16 }}>
          <div className="stack" style={{ gap: 10 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
              <span className="eyebrow" style={{ margin: 0 }}>Order #{shortId(o.id)}</span>
              <Status s={o.status} />
            </div>
            <h1 className="display" style={{ fontSize: 'clamp(32px, 4vw, 52px)' }}>{o.status === 'delivered' ? 'Your clips are ready' : o.status === 'cancelled' ? 'This order was cancelled' : 'Your clips are in the works'}</h1>
            <p className="lead" style={{ fontSize: 16 }}>Placed {fmtDate(o.created_at)} · free {plan.name} plan · {plan.clips} clips/month · {plan.speed.toLowerCase()}</p>
          </div>
          <div style={{ display: 'flex', gap: 10 }}>
            <button className="btn btn-ghost" onClick={() => { navigator.clipboard.writeText(trackUrl(id, token)); toast('Tracking link copied') }}><Icon.Copy size={16} />Copy link</button>
            <button className="btn btn-ghost" onClick={() => { setLoading(true); load() }} aria-label="Refresh"><Icon.Refresh size={16} /></button>
          </div>
        </div>

        {stage >= 0 && (
          <div className="card" style={{ padding: 24 }}>
            <ol style={{ margin: 0, padding: 0, listStyle: 'none', display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: 16 }}>
              {[['Received', 'We have your video'], ['Editing', 'Cutting your best moments'], ['Delivered', 'Download & post']].map(([t, d], i) => {
                const reached = i <= stage
                return (
                  <li key={t} style={{ display: 'flex', gap: 12, alignItems: 'flex-start' }}>
                    <span style={{ display: 'inline-flex', width: 32, height: 32, flex: 'none', borderRadius: 999, alignItems: 'center', justifyContent: 'center', background: reached ? 'var(--accent)' : 'var(--bg-2)', fontWeight: 700, fontSize: 14, transition: 'background .3s' }}>
                      {reached ? <Icon.Check size={16} width={3} /> : i + 1}
                    </span>
                    <span><span style={{ display: 'block', fontWeight: 700 }}>{t}</span><span style={{ fontSize: 14, color: 'var(--muted-2)' }}>{d}</span></span>
                  </li>
                )
              })}
            </ol>
          </div>
        )}

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 24, alignItems: 'flex-start' }}>
          <section className="card stack" style={{ flex: '999 1 520px', minWidth: 0, padding: 28, gap: 20 }} aria-labelledby="clips-h">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
              <h2 id="clips-h" style={{ margin: 0, fontFamily: 'var(--display)', fontSize: 24, letterSpacing: '-0.02em' }}>Your clips</h2>
              {deliveries.length > 0 && <button className="btn btn-ghost" onClick={() => setRev({ open: true, msg: '', sending: false })}>Request changes</button>}
            </div>
            {deliveries.length === 0 ? (
              <div style={{ padding: '40px 20px', borderRadius: 18, background: 'var(--bg-3)', border: '1px dashed var(--line-2)', textAlign: 'center', color: 'var(--muted)' }}>
                <div style={{ display: 'inline-flex', width: 52, height: 52, borderRadius: 16, alignItems: 'center', justifyContent: 'center', background: '#fff', border: '1px solid var(--line)', marginBottom: 12 }}><Icon.Scissors size={22} /></div>
                <div style={{ fontWeight: 600, color: 'var(--ink)' }}>No clips yet</div>
                <div style={{ fontSize: 14, marginTop: 4 }}>Finished clips appear here {plan.speed.toLowerCase()} of us receiving your video.</div>
              </div>
            ) : (
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(200px, 1fr))', gap: 14 }}>
                {deliveries.map((d: any, i: number) => (
                  <div key={d.id} className="stack fade-in" style={{ gap: 10, border: '1px solid var(--line)', borderRadius: 18, padding: 12, animationDelay: `${i * 60}ms` }}>
                    {/\.(mp4|mov|webm)(\?|$)/i.test(d.url) ? (
                      <video src={d.url} controls preload="metadata" style={{ width: '100%', aspectRatio: '9/16', objectFit: 'cover', borderRadius: 12, background: '#111' }} />
                    ) : (
                      <div style={{ aspectRatio: '9/16', borderRadius: 12, background: '#1E1E23', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#fff' }}><Icon.Video size={32} color="#fff" /></div>
                    )}
                    <div style={{ fontWeight: 700, fontSize: 15 }}>{d.title}</div>
                    {d.platform && <div style={{ fontSize: 13, color: 'var(--muted-2)' }}>{d.platform}</div>}
                    {d.caption && <div style={{ fontSize: 13, color: 'var(--muted)', lineHeight: 1.5 }}>{d.caption}</div>}
                    <div style={{ display: 'flex', gap: 8 }}>
                      <a className="btn btn-dark" style={{ flex: 1, minHeight: 44, padding: '8px 12px', fontSize: 14 }} href={d.url} target="_blank" rel="noreferrer" download><Icon.Download size={16} />Download</a>
                      {d.caption && <button className="icon-btn" style={{ border: '1px solid var(--line)' }} aria-label="Copy caption" onClick={() => { navigator.clipboard.writeText(d.caption); toast('Caption copied') }}><Icon.Copy size={16} /></button>}
                    </div>
                  </div>
                ))}
              </div>
            )}
            {revisions.length > 0 && (
              <div className="stack" style={{ gap: 10 }}>
                <div className="label">Your change requests</div>
                {revisions.map((r: any) => (
                  <div key={r.id} className="notice" style={{ justifyContent: 'space-between' }}>
                    <span>{r.message}</span>
                    <span style={{ flex: 'none', fontSize: 12, fontWeight: 700, color: r.resolved ? 'var(--ok)' : 'var(--warn)' }}>{r.resolved ? 'Done' : 'Open'}</span>
                  </div>
                ))}
              </div>
            )}
          </section>

          <aside className="stack" style={{ flex: '1 1 300px', minWidth: 0, gap: 16 }}>
            <div className="card-dark stack" style={{ padding: 24, gap: 14 }}>
              <span style={{ fontSize: 14, fontWeight: 600, color: '#B4B4BC', textTransform: 'uppercase', letterSpacing: '.08em' }}>Order details</span>
              <dl style={{ margin: 0, display: 'flex', flexDirection: 'column', gap: 10, fontSize: 14 }}>
                {[['Plan', `${plan.name} · Free`], ['Platforms', (o.platforms || []).map((x: string) => PLATFORM_LABEL[x]).join(', ')], ['Caption style', STYLE_LABEL[o.caption_style]], ['Clip length', LENGTH_LABEL[o.clip_length]], ['Email', o.email]].map(([k, v]) => (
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
              {o.notes && <div className="notice" style={{ fontSize: 13 }}>{o.notes}</div>}
            </div>
            <p className="help" style={{ textAlign: 'center' }}>Questions? <Link to="/contact">Message us</Link> and mention #{shortId(o.id)}.</p>
          </aside>
        </div>
      </main>

      {rev.open && (
        <div className="modal-back" onClick={(e) => { if (e.target === e.currentTarget) setRev({ ...rev, open: false }) }}>
          <div className="modal stack" role="dialog" aria-modal="true" aria-labelledby="rev-h" style={{ gap: 18 }}>
            <h2 id="rev-h" className="display" style={{ fontSize: 28 }}>Request changes</h2>
            <div className="field">
              <label htmlFor="rev-clip">Which clip?</label>
              <select id="rev-clip" className="select" value={rev.delivery || ''} onChange={(e) => setRev({ ...rev, delivery: e.target.value })}>
                <option value="">All / general</option>
                {deliveries.map((d: any) => <option key={d.id} value={d.id}>{d.title}</option>)}
              </select>
            </div>
            <div className="field">
              <label htmlFor="rev-msg">What should we change?</label>
              <textarea id="rev-msg" className="textarea" rows={4} autoFocus value={rev.msg} onChange={(e) => setRev({ ...rev, msg: e.target.value })} maxLength={2000} placeholder="e.g. Start the clip 3 seconds later, and use our brand yellow for captions." />
            </div>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
              <button className="btn btn-ghost" onClick={() => setRev({ ...rev, open: false })}>Cancel</button>
              <button className="btn btn-dark" disabled={rev.msg.trim().length < 3 || rev.sending} onClick={sendRevision}>{rev.sending ? <Spinner /> : null}Send request</button>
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
