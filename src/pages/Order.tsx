import { useEffect, useRef, useState } from 'react'
import { Link, useLocation, useSearchParams } from 'react-router-dom'
import { Footer, Icon, Nav, Spinner, toast, useTitle } from '../components/ui'
import { PLANS, PlanId, planById } from '../config'
import { detectProvider, fmtBytes, fmtDur, normalizeUrl, saveOrder, shortId, trackPath, trackUrl, youtubeId } from '../orders'
import { backendReady, MAX_UPLOAD_BYTES, supabase, uploadWithProgress } from '../supabase'

interface Vid {
  id: string; kind: 'link' | 'file'; name: string; meta: string; url?: string; path?: string; size?: number
  thumb?: string; progress?: number; state: 'ready' | 'uploading' | 'error'; error?: string; duration?: string
}

const ACCENT = '#F04A26'
const uid = () => (crypto.randomUUID ? crypto.randomUUID() : Math.random().toString(36).slice(2) + Date.now().toString(36))
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/

function linkVideo(url: string): Vid {
  const provider = detectProvider(url)
  const yt = youtubeId(url)
  const short = url.replace(/^https?:\/\//, '').replace(/^www\./, '')
  return { id: uid(), kind: 'link', name: short.length > 70 ? short.slice(0, 67) + '…' : short, meta: `${provider} link`, url, state: 'ready', thumb: yt ? `https://i.ytimg.com/vi/${yt}/mqdefault.jpg` : undefined }
}

function readDuration(file: File): Promise<number> {
  return new Promise((res) => {
    const el = document.createElement(file.type.startsWith('audio') ? 'audio' : 'video')
    const url = URL.createObjectURL(file)
    el.preload = 'metadata'
    el.onloadedmetadata = () => { res(el.duration); URL.revokeObjectURL(url) }
    el.onerror = () => { res(0); URL.revokeObjectURL(url) }
    el.src = url
  })
}

export default function Order() {
  useTitle('Order your clips')
  const loc = useLocation()
  const [params] = useSearchParams()
  const initialPlan = (['starter', 'growth', 'pro'].includes(params.get('plan') || '') ? params.get('plan') : 'growth') as PlanId

  const [step, setStep] = useState(1)
  const [source, setSource] = useState<'link' | 'upload'>(params.get('source') === 'upload' ? 'upload' : 'link')
  const [link, setLink] = useState('')
  const [linkErr, setLinkErr] = useState('')
  const [videos, setVideos] = useState<Vid[]>([])
  const [notes, setNotes] = useState('')
  const [platforms, setPlatforms] = useState({ tiktok: true, reels: true, shorts: true })
  const [style, setStyle] = useState('bold')
  const [length, setLength] = useState('auto')
  const [plan, setPlan] = useState<PlanId>(initialPlan)
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [handle, setHandle] = useState('')
  const [touched, setTouched] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [submitErr, setSubmitErr] = useState('')
  const [done, setDone] = useState<{ id: string; token: string } | null>(null)
  const [drag, setDrag] = useState(false)
  const fileRef = useRef<HTMLInputElement>(null)
  const topRef = useRef<HTMLDivElement>(null)

  // Link handed over from the landing page hero.
  useEffect(() => {
    const incoming = (loc.state as any)?.link as string | undefined
    if (incoming) {
      const u = normalizeUrl(incoming)
      if (u) setVideos([linkVideo(u)])
      else setLink(incoming)
      window.history.replaceState({}, '')
    }
  }, [])

  useEffect(() => { window.scrollTo({ top: 0, behavior: 'smooth' }) }, [step, done])

  const p = planById(plan)
  const onPlatforms = (Object.keys(platforms) as (keyof typeof platforms)[]).filter((k) => platforms[k])
  const platformText = onPlatforms.map((k) => ({ tiktok: 'TikTok', reels: 'Reels', shorts: 'Shorts' }[k])).join(', ') || 'None yet'
  const styleText = { bold: 'Bold pop', clean: 'Clean', karaoke: 'Karaoke' }[style]
  const readyVideos = videos.filter((v) => v.state === 'ready')
  const uploading = videos.some((v) => v.state === 'uploading')
  const nameOk = name.trim().length >= 2
  const emailOk = EMAIL_RE.test(email.trim())

  const tooMany = readyVideos.length > p.videos
  const nextDisabled = (step === 1 && (readyVideos.length === 0 || uploading)) || (step === 2 && onPlatforms.length === 0) || (step === 3 && tooMany) || submitting

  function addLink() {
    const u = normalizeUrl(link)
    if (!u) { setLinkErr('Please paste a full link, e.g. https://youtube.com/watch?v=…'); return }
    if (videos.some((v) => v.url === u)) { setLinkErr('You already added this link.'); return }
    setVideos((vs) => [...vs, linkVideo(u)])
    setLink(''); setLinkErr('')
  }

  async function addFiles(files: FileList | File[]) {
    if (!backendReady) { toast('Uploads are not connected yet — paste a link instead.'); return }
    for (const file of Array.from(files)) {
      if (!/^(video|audio)\//.test(file.type) && !/\.(mp4|mov|m4a|mp3|wav|webm|mkv|avi)$/i.test(file.name)) {
        toast(`${file.name} isn’t a video or audio file`); continue
      }
      if (file.size > MAX_UPLOAD_BYTES) {
        setVideos((vs) => [...vs, { id: uid(), kind: 'file', name: file.name, meta: fmtBytes(file.size), state: 'error', error: 'Over 50 MB — share it as a Drive/Dropbox link instead.' }])
        continue
      }
      const id = uid()
      const safe = file.name.replace(/[^\w.\-]+/g, '_').slice(-80)
      const path = `incoming/${id}/${safe}`
      setVideos((vs) => [...vs, { id, kind: 'file', name: file.name, meta: fmtBytes(file.size), path, size: file.size, progress: 0, state: 'uploading' }])
      readDuration(file).then((d) => {
        const ds = fmtDur(d)
        if (ds) setVideos((vs) => vs.map((v) => (v.id === id ? { ...v, duration: ds } : v)))
      })
      uploadWithProgress(path, file, (pct) => setVideos((vs) => vs.map((v) => (v.id === id ? { ...v, progress: pct } : v))))
        .then(() => setVideos((vs) => vs.map((v) => (v.id === id ? { ...v, state: 'ready', progress: 100 } : v))))
        .catch((e) => setVideos((vs) => vs.map((v) => (v.id === id ? { ...v, state: 'error', error: e.message } : v))))
    }
  }

  async function submit() {
    setTouched(true)
    if (!nameOk || !emailOk) return
    if (!backendReady) { setSubmitErr('Ordering is not connected yet. Please try again shortly.'); return }
    setSubmitting(true); setSubmitErr('')
    const payload = {
      name: name.trim(), email: email.trim().toLowerCase(), handle: handle.trim(), notes: notes.trim(),
      plan, platforms: onPlatforms, caption_style: style, clip_length: length,
      videos: readyVideos.map((v) => ({ kind: v.kind, url: v.url || null, storage_path: v.path || null, file_name: v.kind === 'file' ? v.name : null, size_bytes: v.size || null, duration: v.duration || null })),
    }
    const { data, error } = await supabase.rpc('place_order', { payload })
    if (error || !data) {
      setSubmitting(false)
      setSubmitErr(error?.message || 'Something went wrong. Please try again.')
      return
    }
    const { id, token } = data as { id: string; token: string }
    saveOrder({ id, token, plan, created: new Date().toISOString() })
    setSubmitting(false)
    setDone({ id, token })
  }

  function next() {
    if (nextDisabled) return
    if (step < 3) setStep(step + 1)
    else submit()
  }

  function reset() {
    setDone(null); setStep(1); setVideos([]); setLink(''); setNotes(''); setTouched(false)
  }

  const steps = ['Your video', 'Style', 'Plan & details']
  const stepper = !done && (
    <ol className="steps" aria-label="Order steps">
      {steps.map((label, i) => {
        const n = i + 1
        const cls = n === step ? 'cur' : n < step ? 'done' : ''
        return (
          <li key={label} className={cls} aria-current={n === step ? 'step' : undefined}>
            <span className="n">{n < step ? <Icon.Check size={14} width={3} /> : n}</span>
            <span className="lbl">{label}</span>
            {i < 2 && <span className="sep" aria-hidden="true" />}
          </li>
        )
      })}
    </ol>
  )

  if (done) {
    const url = trackUrl(done.id, done.token)
    return (
      <div>
        <Nav center={<span />} />
        <main className="fade-in" style={{ maxWidth: 760, margin: '0 auto', padding: '48px 24px 96px', display: 'flex', flexDirection: 'column', alignItems: 'center', textAlign: 'center', gap: 28 }}>
          <span style={{ display: 'inline-flex', width: 80, height: 80, borderRadius: 999, alignItems: 'center', justifyContent: 'center', background: ACCENT, animation: 'cw-pop .5s var(--ease)' }}><Icon.Check size={40} width={2.6} color="#111113" /></span>
          <h1 className="display" style={{ fontSize: 'clamp(40px, 5vw, 64px)', lineHeight: 0.98 }}>You're in. Go record the next one.</h1>
          <p style={{ margin: 0, fontSize: 18, lineHeight: 1.55, color: 'var(--muted)', maxWidth: 560 }}>
            Order <b>#{shortId(done.id)}</b> is in and our AI editor has already started. Your clips land on your order page in a few minutes — it updates by itself.
          </p>
          <div className="card" style={{ width: '100%', padding: 20, display: 'flex', flexDirection: 'column', gap: 12, textAlign: 'left' }}>
            <div style={{ fontWeight: 700 }}>Your private tracking link</div>
            <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
              <input className="input" readOnly value={url} onFocus={(e) => e.target.select()} style={{ flex: '1 1 280px', fontSize: 14 }} aria-label="Tracking link" />
              <button className="btn btn-ghost" onClick={() => { navigator.clipboard.writeText(url); toast('Link copied') }}><Icon.Copy size={16} />Copy</button>
            </div>
            <p className="help">Bookmark it — your status and finished clips appear there. It's also saved under “My orders” on this device.</p>
          </div>
          <ol style={{ margin: 0, padding: 0, listStyle: 'none', width: '100%', display: 'flex', flexDirection: 'column', gap: 10, textAlign: 'left' }}>
            {[
              ['Our AI watches your video', 'It transcribes every word and finds the strongest moments.'],
              ['The best moments get cut', 'Hooks, captions, zooms and sound, in your chosen style.'],
              ['Clips land on your order page', 'Usually in under 5 minutes. Download, remake, post.'],
            ].map(([t, d], i) => (
              <li key={t} className="card" style={{ display: 'flex', alignItems: 'center', gap: 16, padding: '18px 20px', borderRadius: 18 }}>
                <span style={{ display: 'inline-flex', width: 36, height: 36, flex: 'none', borderRadius: 999, alignItems: 'center', justifyContent: 'center', background: i === 0 ? 'var(--ink)' : 'var(--bg-2)', color: i === 0 ? '#fff' : 'var(--ink)', fontWeight: 700, fontSize: 14 }}>{i + 1}</span>
                <span><span style={{ display: 'block', fontWeight: 600 }}>{t}</span><span style={{ fontSize: 14, color: 'var(--muted-2)' }}>{d}</span></span>
              </li>
            ))}
          </ol>
          <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: 12 }}>
            <Link to={trackPath(done.id, done.token)} className="btn btn-dark btn-lg">Open my order <Icon.Arrow size={16} /></Link>
            <button className="btn btn-outline btn-lg" onClick={reset}>Send another video</button>
          </div>
        </main>
        <Footer />
      </div>
    )
  }

  return (
    <div ref={topRef}>
      <Nav center={stepper} />
      <main className="wrap" style={{ paddingTop: 24, paddingBottom: 80, display: 'flex', flexWrap: 'wrap', gap: 24, alignItems: 'flex-start' }}>
        <div className="card stack" style={{ flex: '999 1 560px', minWidth: 0, borderRadius: 28, padding: 'clamp(24px, 3.5vw, 44px)', gap: 32 }}>
          {!backendReady && <div className="notice err">The order system isn’t connected yet. You can look around, but orders can’t be placed right now.</div>}

          {step === 1 && (
            <div key="s1" className="stack fade-in" style={{ gap: 28 }}>
              <div className="stack" style={{ gap: 8 }}>
                <h1 className="display" style={{ fontSize: 'clamp(32px, 3.6vw, 44px)', lineHeight: 1.02, letterSpacing: '-0.035em' }}>Send us your long video</h1>
                <p className="lead" style={{ fontSize: 16 }}>Podcasts, webinars, interviews, livestreams, YouTube videos — anything over a few minutes works.</p>
              </div>
              <div role="tablist" aria-label="How to send" className="seg soft" style={{ alignSelf: 'flex-start' }}>
                <button type="button" role="tab" aria-selected={source === 'link'} onClick={() => setSource('link')}>Paste a link</button>
                <button type="button" role="tab" aria-selected={source === 'upload'} onClick={() => setSource('upload')}>Upload a file</button>
              </div>

              {source === 'link' ? (
                <form className="field" onSubmit={(e) => { e.preventDefault(); addLink() }}>
                  <label htmlFor="video-link">Video link</label>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
                    <input id="video-link" className={'input' + (linkErr ? ' invalid' : '')} type="text" inputMode="url" value={link} onChange={(e) => { setLink(e.target.value); setLinkErr('') }} placeholder="https://youtube.com/watch?v=…" style={{ flex: '1 1 280px', width: 'auto' }} autoFocus />
                    <button type="submit" className="btn btn-dark" style={{ borderRadius: 14, minHeight: 52 }}>Add video</button>
                  </div>
                  {linkErr ? <p className="error-text" role="alert">{linkErr}</p> : <p className="help">YouTube, Google Drive, Dropbox, Vimeo, Zoom cloud recordings. Make sure the link is viewable by anyone with it.</p>}
                </form>
              ) : (
                <>
                  <input ref={fileRef} type="file" accept="video/*,audio/*,.mp4,.mov,.m4a,.mp3,.wav,.webm,.mkv" multiple hidden onChange={(e) => { if (e.target.files) addFiles(e.target.files); e.target.value = '' }} />
                  <button type="button" className={'dropzone' + (drag ? ' drag' : '')} onClick={() => fileRef.current?.click()}
                    onDragOver={(e) => { e.preventDefault(); setDrag(true) }} onDragLeave={() => setDrag(false)}
                    onDrop={(e) => { e.preventDefault(); setDrag(false); if (e.dataTransfer.files?.length) addFiles(e.dataTransfer.files) }}>
                    <span style={{ display: 'inline-flex', width: 52, height: 52, borderRadius: 16, alignItems: 'center', justifyContent: 'center', background: 'var(--ink)' }}><Icon.Upload size={24} color="#fff" /></span>
                    <span style={{ fontSize: 17, fontWeight: 600 }}>{drag ? 'Drop it!' : 'Drop a video here or choose a file'}</span>
                    <span style={{ fontSize: 14, color: 'var(--muted-2)' }}>MP4, MOV, M4A, MP3 · up to 50 MB per file · bigger? paste a link</span>
                  </button>
                </>
              )}

              {videos.length > 0 && (
                <div className="stack" style={{ gap: 10 }}>
                  <div className="label">Added ({videos.length})</div>
                  {videos.map((v) => (
                    <div key={v.id} className="video-row">
                      <span className="thumb">{v.thumb ? <img src={v.thumb} alt="" /> : v.kind === 'link' ? <Icon.Link size={20} /> : <Icon.Video size={20} />}</span>
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div style={{ fontSize: 15, fontWeight: 600, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{v.name}</div>
                        <div style={{ fontSize: 13, color: v.state === 'error' ? '#b42318' : 'var(--muted-2)' }}>
                          {v.state === 'error' ? v.error : [v.meta, v.duration].filter(Boolean).join(' · ')}
                        </div>
                        {v.state === 'uploading' && <div className="bar" aria-label={`Uploading ${v.progress}%`}><div style={{ width: `${v.progress}%` }} /></div>}
                      </div>
                      {v.state === 'ready' && <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 13, fontWeight: 600, color: 'var(--ok)' }}><Icon.Check size={16} width={2.6} />Ready</span>}
                      {v.state === 'uploading' && <span style={{ fontSize: 13, fontWeight: 600, color: 'var(--muted-2)', fontVariantNumeric: 'tabular-nums' }}>{v.progress}%</span>}
                      <button type="button" className="icon-btn" aria-label={`Remove ${v.name}`} onClick={() => setVideos((vs) => vs.filter((x) => x.id !== v.id))}><Icon.X size={18} color="#5B5B63" /></button>
                    </div>
                  ))}
                </div>
              )}

              <div className="field">
                <label htmlFor="notes">Anything we should know? <span className="opt">(optional)</span></label>
                <textarea id="notes" className="textarea" rows={3} value={notes} onChange={(e) => setNotes(e.target.value)} maxLength={4000} placeholder="Timestamps you love, topics to avoid, who's speaking…" />
              </div>
            </div>
          )}

          {step === 2 && (
            <div key="s2" className="stack fade-in" style={{ gap: 32 }}>
              <div className="stack" style={{ gap: 8 }}>
                <h1 className="display" style={{ fontSize: 'clamp(32px, 3.6vw, 44px)', lineHeight: 1.02, letterSpacing: '-0.035em' }}>How should your clips look?</h1>
                <p className="lead" style={{ fontSize: 16 }}>Pick a look. Don't love it? You can remake your clips in another style from your order page.</p>
              </div>
              <fieldset style={{ margin: 0, padding: 0, border: 0 }}>
                <legend className="label" style={{ padding: 0, marginBottom: 12 }}>Where will you post?</legend>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
                  {([['tiktok', 'TikTok'], ['reels', 'Instagram Reels'], ['shorts', 'YouTube Shorts']] as const).map(([id, label]) => (
                    <button key={id} type="button" className="chip" aria-pressed={platforms[id]} onClick={() => setPlatforms({ ...platforms, [id]: !platforms[id] })}>
                      <span className="box">{platforms[id] && <Icon.Check size={12} width={3.4} color="#111113" />}</span>{label}
                    </button>
                  ))}
                </div>
                {onPlatforms.length === 0 && <p className="error-text" style={{ marginTop: 10 }}>Pick at least one platform.</p>}
              </fieldset>
              <fieldset style={{ margin: 0, padding: 0, border: 0 }}>
                <legend className="label" style={{ padding: 0, marginBottom: 12 }}>Caption style</legend>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: 12 }}>
                  {[
                    { id: 'bold', label: 'Bold pop', desc: 'Big uppercase, key word highlighted', pre: 'nobody', hl: 'tells you', w: 800, s: 17, tt: 'uppercase', hb: ACCENT, hc: '#111113' },
                    { id: 'clean', label: 'Clean', desc: 'Calm sentence case for experts', pre: 'Nobody tells you', hl: 'this', w: 600, s: 15, tt: 'none', hb: 'transparent', hc: '#FFFFFF' },
                    { id: 'karaoke', label: 'Karaoke', desc: 'Words light up as they are spoken', pre: 'NOBODY', hl: 'TELLS', w: 800, s: 17, tt: 'uppercase', hb: 'transparent', hc: '#FFD43B' },
                  ].map((c) => (
                    <button key={c.id} type="button" className="opt-card" aria-pressed={style === c.id} onClick={() => setStyle(c.id)}>
                      <div style={{ position: 'relative', height: 150, borderRadius: 14, overflow: 'hidden', background: '#1E1E23', display: 'flex', alignItems: 'flex-end', justifyContent: 'center', paddingBottom: 22 }}>
                        <div className="blob" style={{ left: '50%', bottom: -14, transform: 'translateX(-50%)', width: '70%', height: 70, borderRadius: '50% 50% 0 0', background: '#34343B' }} />
                        <div className="blob" style={{ left: '50%', bottom: 44, transform: 'translateX(-50%)', width: 54, height: 54, background: '#45454D' }} />
                        <div style={{ position: 'relative', textAlign: 'center', color: '#fff', fontWeight: c.w, fontSize: c.s, textTransform: c.tt as any, lineHeight: 1.3, textShadow: '0 2px 8px rgba(0,0,0,.6)' }}>{c.pre} <span style={{ background: c.hb, color: c.hc, padding: '1px 5px', borderRadius: 5, textShadow: 'none' }}>{c.hl}</span></div>
                      </div>
                      <span style={{ padding: '0 4px 4px', display: 'flex', flexDirection: 'column', gap: 2 }}><span style={{ fontSize: 15, fontWeight: 700 }}>{c.label}</span><span style={{ fontSize: 13, color: 'var(--muted-2)' }}>{c.desc}</span></span>
                    </button>
                  ))}
                </div>
              </fieldset>
              <fieldset style={{ margin: 0, padding: 0, border: 0 }}>
                <legend className="label" style={{ padding: 0, marginBottom: 12 }}>Clip length</legend>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
                  {[['short', 'Under 30 sec'], ['mid', '30–60 sec'], ['auto', 'Let the AI decide']].map(([id, label]) => (
                    <button key={id} type="button" className="chip sq" aria-pressed={length === id} onClick={() => setLength(id)}>{label}</button>
                  ))}
                </div>
              </fieldset>
            </div>
          )}

          {step === 3 && (
            <form key="s3" className="stack fade-in" style={{ gap: 32 }} onSubmit={(e) => { e.preventDefault(); next() }}>
              <div className="stack" style={{ gap: 8 }}>
                <h1 className="display" style={{ fontSize: 'clamp(32px, 3.6vw, 44px)', lineHeight: 1.02, letterSpacing: '-0.035em' }}>Pick your plan</h1>
                <p className="lead" style={{ fontSize: 16 }}>Monthly, no contract. Switch or cancel whenever you like.</p>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))', gap: 12 }}>
                {PLANS.map((x) => (
                  <button key={x.id} type="button" className="plan-opt" aria-pressed={plan === x.id} onClick={() => setPlan(x.id)}>
                    {x.popular && <span style={{ position: 'absolute', top: -12, right: 16, padding: '4px 10px', borderRadius: 999, background: ACCENT, color: 'var(--ink)', fontSize: 12, fontWeight: 700 }}>Most popular</span>}
                    <span style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                      <span style={{ fontFamily: 'var(--display)', fontWeight: 700, fontSize: 20 }}>{x.name}</span>
                      <span className="radio"><span /></span>
                    </span>
                    <span style={{ display: 'flex', alignItems: 'baseline', gap: 4 }}><span style={{ fontFamily: 'var(--display)', fontWeight: 800, fontSize: 36, letterSpacing: '-0.03em', lineHeight: 1 }}>Free</span></span>
                    <span style={{ fontSize: 14, color: 'var(--muted)' }}>{x.clips} clips per video · up to {x.videos} video{x.videos > 1 ? 's' : ''}</span>
                  </button>
                ))}
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 16 }}>
                <div className="field">
                  <label htmlFor="name">Your name</label>
                  <input id="name" className={'input' + (touched && !nameOk ? ' invalid' : '')} type="text" autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} placeholder="First and last name" maxLength={120} />
                  {touched && !nameOk && <p className="error-text">Please enter your name.</p>}
                </div>
                <div className="field">
                  <label htmlFor="email">Email for deliveries</label>
                  <input id="email" className={'input' + (touched && !emailOk ? ' invalid' : '')} type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" maxLength={200} />
                  {touched && !emailOk && <p className="error-text">Please enter a valid email.</p>}
                </div>
                <div className="field">
                  <label htmlFor="handle">Channel or handle <span className="opt">(optional)</span></label>
                  <input id="handle" className="input" type="text" value={handle} onChange={(e) => setHandle(e.target.value)} placeholder="@yourchannel" maxLength={120} />
                </div>
              </div>
              <div className="notice">
                <Icon.Lock size={20} />
                <span>Completely free — no card needed. Editing starts the moment you place your order.</span>
              </div>
              {tooMany && <div className="notice err" role="alert">The {p.name} plan takes up to {p.videos} video{p.videos > 1 ? 's' : ''} per order and you added {readyVideos.length}. Pick a bigger plan or remove a video in step 1.</div>}
              {submitErr && <div className="notice err" role="alert">{submitErr}</div>}
              <button type="submit" hidden />
            </form>
          )}

          <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 12, paddingTop: 24, borderTop: '1px solid #EEEEE8' }}>
            {step > 1 ? (
              <button type="button" className="btn btn-ghost" style={{ minHeight: 52 }} onClick={() => setStep(step - 1)} disabled={submitting}>Back</button>
            ) : (
              <span style={{ fontSize: 14, color: 'var(--muted-2)' }}>{uploading ? 'Hang tight — uploading…' : readyVideos.length ? 'You can add more than one video.' : 'Add at least one video to continue.'}</span>
            )}
            <button type="button" className="btn btn-dark" style={{ minHeight: 52, padding: '0 26px', fontSize: 16 }} onClick={next} disabled={nextDisabled}>
              {submitting ? <><Spinner /> Placing order…</> : <>{step === 3 ? 'Place free order' : 'Continue'}<Icon.Arrow size={16} /></>}
            </button>
          </div>
        </div>

        <aside aria-label="Order summary" className="stack" style={{ flex: '1 1 320px', minWidth: 0, gap: 16, position: 'sticky', top: 96 }}>
          <div className="card-dark stack" style={{ padding: 28, gap: 20 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span style={{ fontSize: 14, fontWeight: 600, color: '#B4B4BC', textTransform: 'uppercase', letterSpacing: '.08em' }}>Your order</span>
              <span style={{ padding: '4px 10px', borderRadius: 999, background: ACCENT, color: 'var(--ink)', fontSize: 12, fontWeight: 700 }}>{p.name}</span>
            </div>
            <div style={{ display: 'flex', alignItems: 'baseline', gap: 6 }}><span key={p.id} className="fade-in" style={{ fontFamily: 'var(--display)', fontWeight: 800, fontSize: 52, letterSpacing: '-0.04em', lineHeight: 1 }}>Free</span><span style={{ color: '#B4B4BC' }}>€0/month</span></div>
            <dl style={{ margin: 0, display: 'flex', flexDirection: 'column', gap: 12, fontSize: 15 }}>
              {[['Clips per video', p.clips], ['Videos added', `${readyVideos.length} of ${p.videos}`], ['Platforms', platformText], ['Caption style', styleText], ['Ready in', 'Usually < 5 min']].map(([k, v]) => (
                <div key={k as string} style={{ display: 'flex', justifyContent: 'space-between', gap: 12 }}><dt style={{ color: '#B4B4BC' }}>{k}</dt><dd style={{ margin: 0, fontWeight: 600, textAlign: 'right' }}>{v}</dd></div>
              ))}
            </dl>
            <div style={{ height: 1, background: '#2A2A30' }} />
            <p style={{ margin: 0, fontSize: 14, lineHeight: 1.55, color: '#B4B4BC' }}>Edited automatically by AI. No card, no contract.</p>
          </div>
          <div className="card stack" style={{ padding: 24, gap: 14 }}>
            <div style={{ fontSize: 15, fontWeight: 700 }}>Every clip includes</div>
            <ul className="check-list" style={{ fontSize: 14, color: 'var(--muted)', gap: 10 }}>
              {['Hook in the first seconds', 'Animated captions', 'Clean cuts, zooms & 9:16 reframing', 'Title & description ready to paste'].map((t) => <li key={t}><Icon.Check size={16} width={2.6} color="#111113" />{t}</li>)}
            </ul>
          </div>
        </aside>
      </main>
    </div>
  )
}
