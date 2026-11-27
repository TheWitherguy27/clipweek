import { useEffect, useMemo, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { Footer, Icon, Nav, Reveal, useTitle } from '../components/ui'
import { PLANS } from '../config'
import { bars, examples, ExKey, faqs, G, galleryA, galleryB, week, weekClips } from '../data'

const ACCENT = '#F04A26'

function Person({ duo }: { duo: boolean }) {
  if (duo) return (
    <>
      <div className="blob" style={{ left: '-6%', bottom: '-6%', width: '58%', aspectRatio: '1/0.8', borderRadius: '50% 50% 0 0', background: 'rgba(17,17,19,.5)' }} />
      <div className="blob" style={{ left: '10%', bottom: '22%', width: '28%', aspectRatio: '1', background: 'rgba(17,17,19,.58)' }} />
      <div className="blob" style={{ right: '-6%', bottom: '-6%', width: '58%', aspectRatio: '1/0.8', borderRadius: '50% 50% 0 0', background: 'rgba(17,17,19,.6)' }} />
      <div className="blob" style={{ right: '10%', bottom: '22%', width: '28%', aspectRatio: '1', background: 'rgba(17,17,19,.68)' }} />
    </>
  )
  return (
    <>
      <div className="blob" style={{ left: '50%', bottom: '-6%', width: '84%', marginLeft: '-42%', aspectRatio: '1/0.8', borderRadius: '50% 50% 0 0', background: 'rgba(17,17,19,.55)' }} />
      <div className="blob" style={{ left: '50%', bottom: '25%', width: '38%', marginLeft: '-19%', aspectRatio: '1', background: 'rgba(17,17,19,.62)' }} />
    </>
  )
}

function GalleryCard({ g }: { g: G }) {
  return (
    <div className="gcard-wrap">
      <div className="gcard" style={{ background: g.bg }}>
        <div className="blob" style={{ top: '-18%', right: '-38%', width: '100%', aspectRatio: '1', background: 'rgba(255,255,255,.14)' }} />
        <div className="blob" style={{ left: '-32%', bottom: '34%', width: '70%', aspectRatio: '1', background: 'rgba(0,0,0,.1)' }} />
        <Person duo={g.duo} />
        <div className="t"><div>{g.l1}</div><div style={{ color: g.hl }}>{g.l2}</div></div>
        <div className="cap">{g.cp} <span>{g.ch}</span></div>
        <div className="meta"><span>{g.niche}</span><span>{g.platform}</span></div>
      </div>
    </div>
  )
}

function Pin({ left, top, rot, w, delay, dur, children }: any) {
  return (
    <div className="pin" aria-hidden="true" style={{ left, top }}>
      <div style={{ left: -w / 2, width: w, transform: `rotate(${rot}deg)` }}>
        <div className="sway" style={{ animationDuration: `${dur}s`, animationDelay: `${delay}s` }}>{children}</div>
      </div>
    </div>
  )
}
const Mic = () => <svg width="40" height="66" viewBox="0 0 40 66"><rect x="12" y="2" width="16" height="28" rx="8" fill="#111113" /><path d="M15 10h10M15 15h10M15 20h10" stroke="#55555D" strokeWidth="1.5" strokeLinecap="round" /><path d="M8 22a12 12 0 0 0 24 0" fill="none" stroke="#111113" strokeWidth="2.5" strokeLinecap="round" /><path d="M20 34v26" stroke="#111113" strokeWidth="2.5" /><path d="M11 62h18" stroke="#111113" strokeWidth="3" strokeLinecap="round" /><circle cx="20" cy="9" r="1.8" fill={ACCENT} /></svg>
const Cam = () => <svg width="56" height="66" viewBox="0 0 56 66"><rect x="6" y="6" width="34" height="22" rx="5" fill="#111113" /><path d="M40 13l10-5v18l-10-5z" fill="#111113" /><circle cx="23" cy="17" r="6" fill="#2E2E35" stroke="#6A6A72" strokeWidth="1.5" /><circle cx="12" cy="11" r="2" fill={ACCENT} /><path d="M23 28v8M23 36l-12 28M23 36l12 28M23 36v28" stroke="#111113" strokeWidth="2.5" strokeLinecap="round" /></svg>
const Flag = () => <svg width="44" height="64" viewBox="0 0 44 64"><path d="M7 4v56" stroke="#111113" strokeWidth="2.5" strokeLinecap="round" /><path d="M8.5 6h28a3 3 0 0 1 3 3v15a3 3 0 0 1-3 3h-28z" fill={ACCENT} /><path d="M20 11.5v10l8-5z" fill="#FFFFFF" /><ellipse cx="7" cy="62" rx="6" ry="2" fill="#111113" fillOpacity="0.2" /></svg>
const Mobile = () => <svg width="40" height="62" viewBox="0 0 40 62"><rect x="4" y="2" width="32" height="56" rx="7" fill="#111113" /><rect x="7" y="6" width="26" height="48" rx="4" fill="#2E2E35" /><circle cx="20" cy="22" r="5" fill="#55555D" /><path d="M11 38c0-5 4-8 9-8s9 3 9 8v4H11z" fill="#55555D" /><rect x="10" y="44" width="20" height="4" rx="2" fill={ACCENT} /><ellipse cx="20" cy="60" rx="9" ry="2" fill="#111113" fillOpacity="0.2" /></svg>

function Hero() {
  const nav = useNavigate()
  const [link, setLink] = useState('')
  const [err, setErr] = useState('')
  const go = (e?: React.FormEvent) => {
    e?.preventDefault()
    const v = link.trim()
    if (v && !/^(https?:\/\/)?[\w-]+(\.[\w-]+)+/i.test(v)) { setErr('That doesn’t look like a link. Try a YouTube, Drive or Dropbox URL.'); return }
    nav('/order', { state: { link: v } })
  }
  return (
    <section id="top" className="hero">
      <div className="hero-glow" aria-hidden="true" />
      <div className="hero-copy">
        <div className="pill-badge fade-in">
          <span className="dot"><svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="#111113" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M6 4l14 8-14 8z" /></svg></span>
          Short-form clipping for podcasters, coaches &amp; creators
        </div>
        <h1 className="display fade-in">One long video.<br /><span className="accent">A week of shorts.</span></h1>
        <p className="sub fade-in">Send us your podcast, webinar or livestream. Our AI editor finds the moments worth watching and turns them into TikToks, Reels and Shorts — hooked, captioned and cut tight. Usually in under 5 minutes.</p>
        <form className="linkbox fade-in" onSubmit={go}>
          <label htmlFor="hero-link">
            <Icon.Link size={20} color="#5B5B63" />
            <span className="sr-only">Video link</span>
            <input id="hero-link" type="text" inputMode="url" value={link} onChange={(e) => { setLink(e.target.value); setErr('') }} placeholder="Paste a YouTube, Drive, Dropbox or Zoom link" />
          </label>
          <Link to="/order?source=upload" className="btn btn-ghost" style={{ borderWidth: 1 }}><Icon.Upload size={18} />Upload file</Link>
          <button type="submit" className="btn btn-dark">Get my clips <Icon.Arrow size={16} /></button>
          {err && <div className="err" role="alert">{err}</div>}
        </form>
      </div>

      <div className="globe-stage">
        <div className="globe" aria-hidden="true"><img src={`${import.meta.env.BASE_URL}globe.svg`} alt="" /></div>
        <Pin left="calc(50% - 760px)" top={458} rot={-57.6} w={40} dur={5} delay={-2}><Mic /></Pin>
        <Pin left="calc(50% - 600px)" top={269} rot={-41.8} w={56} dur={6} delay={-4}><Cam /></Pin>
        <Pin left="calc(50% - 420px)" top={144} rot={-27.8} w={44} dur={4.5} delay={-1}><Flag /></Pin>
        <Pin left="calc(50% + 420px)" top={144} rot={27.8} w={40} dur={5.5} delay={-3}><Mobile /></Pin>
        <Pin left="calc(50% + 600px)" top={269} rot={41.8} w={44} dur={4.8} delay={-2.5}><Flag /></Pin>
        <Pin left="calc(50% + 760px)" top={458} rot={57.6} w={56} dur={6.5} delay={-5}><Cam /></Pin>
        <div className="trust">
          {['Edited automatically by AI', 'Clips in under 5 minutes', '100% free — no card needed'].map((t) => (
            <span key={t}><Icon.Check size={16} />{t}</span>
          ))}
        </div>
        <div className="globe-fade" aria-hidden="true" />
      </div>
    </section>
  )
}

function Gallery() {
  return (
    <section aria-labelledby="gallery-title" style={{ padding: '24px 0 112px', display: 'flex', flexDirection: 'column', gap: 48, overflow: 'hidden' }}>
      <Reveal className="wrap stack" style={{ alignItems: 'center', textAlign: 'center', gap: 14 }}>
        <div style={{ fontSize: 14, fontWeight: 600, color: 'var(--muted-2)' }}>Made with Clipweek</div>
        <h2 id="gallery-title" className="display" style={{ fontSize: 'clamp(36px, 4.8vw, 64px)' }}>See what people are making</h2>
        <p className="lead" style={{ maxWidth: 560 }}>Clips cut from podcasts, webinars, interviews and livestreams — ready for TikTok, Reels and Shorts.</p>
      </Reveal>
      <div className="marquee">
        <div className="track l">{[...galleryA, ...galleryA].map((g, i) => <GalleryCard key={i} g={g} />)}</div>
        <div className="track r">{[...galleryB, ...galleryB].map((g, i) => <GalleryCard key={i} g={g} />)}</div>
      </div>
    </section>
  )
}

function WeekBoard() {
  const b = useMemo(() => bars(ACCENT), [])
  return (
    <section aria-label="From one video to a week of clips" className="wrap" style={{ paddingTop: 24, paddingBottom: 96 }}>
      <Reveal className="card stack" style={{ borderRadius: 32, padding: 'clamp(20px, 3vw, 40px)', gap: 28 }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <span style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', width: 40, height: 40, borderRadius: 12, background: 'var(--bg-2)' }}><Icon.Video size={20} /></span>
            <div>
              <div style={{ fontWeight: 600, fontSize: 15 }}>episode-142-final.mp4</div>
              <div style={{ fontSize: 13, color: 'var(--muted-2)' }}>1:18:42 · horizontal · 2 speakers</div>
            </div>
          </div>
          <div style={{ display: 'inline-flex', alignItems: 'center', gap: 8, fontSize: 14, fontWeight: 600, padding: '8px 14px', borderRadius: 999, background: 'var(--bg-2)' }}>
            <span style={{ width: 8, height: 8, borderRadius: 999, background: ACCENT, animation: 'cw-pulse 1.6s ease-in-out infinite' }} />5 moments picked for this week
          </div>
        </div>
        <div className="waveform" aria-hidden="true">{b.map((x, i) => <div key={i} style={{ height: x.h, background: x.c }} />)}</div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: 20 }}>
          {weekClips.map((c, i) => (
            <Reveal key={c.day} delay={i * 80} className="stack" style={{ gap: 10 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 8, fontSize: 13 }}>
                <span style={{ fontWeight: 700 }}>{c.day}</span>
                <span style={{ color: 'var(--muted-2)' }}>{c.time} · {c.type}</span>
              </div>
              <div className="vclip" style={{ background: c.bg }}>
                <div className="blob" style={{ left: '50%', bottom: '-6%', transform: 'translateX(-50%)', width: '80%', aspectRatio: '1/0.8', borderRadius: '50% 50% 0 0', background: '#34343B' }} />
                <div className="blob" style={{ left: '50%', bottom: '25%', transform: 'translateX(-50%)', width: '36%', aspectRatio: '1', background: '#45454D' }} />
                <div className="plat">{c.platform}</div>
                <div className="hook">{c.hook}</div>
                <div className="cap">{c.pre} <span className="hl">{c.hl}</span> {c.post}</div>
                <div className="prog"><div style={{ animationDelay: `${-i * 1.3}s` }} /></div>
              </div>
            </Reveal>
          ))}
        </div>
      </Reveal>
    </section>
  )
}

function How() {
  const steps = [
    { n: '01', icon: <Icon.Upload size={22} color="#fff" />, bg: 'var(--ink)', t: 'Send your video', d: "Upload a file or paste a link to your podcast, webinar, interview or livestream. Add notes if there's a moment you love." },
    { n: '02', icon: <Icon.Scissors size={22} color="#fff" />, bg: 'var(--ink)', t: 'Our AI finds and edits the best bits', d: 'It transcribes every word, scores every moment for hooks, energy and payoff, then cuts the best ones — pauses and ums removed, captions burned in.' },
    { n: '03', icon: <Icon.Calendar size={22} color="#111113" />, bg: ACCENT, t: 'Post all week', d: 'Minutes later, download vertical, ready-to-post clips with a title, description and hashtags for each. One recording, content for the whole week.' },
  ]
  return (
    <section id="how" className="wrap section stack" style={{ gap: 48 }}>
      <Reveal className="stack" style={{ gap: 14, maxWidth: 720 }}>
        <div className="eyebrow">How it works</div>
        <h2 className="display h2">You hit record.<br />We do everything after.</h2>
      </Reveal>
      <div className="grid-auto" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))' }}>
        {steps.map((s, i) => (
          <Reveal key={s.n} delay={i * 100} className="card stack" style={{ padding: 32, gap: 18 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span className="icon-tile" style={{ background: s.bg }}>{s.icon}</span>
              <span style={{ fontFamily: 'var(--display)', fontWeight: 700, fontSize: 15, color: 'var(--muted-2)' }}>{s.n}</span>
            </div>
            <h3 style={{ margin: 0, fontFamily: 'var(--display)', fontWeight: 700, fontSize: 24, letterSpacing: '-0.02em' }}>{s.t}</h3>
            <p style={{ margin: 0, fontSize: 16, lineHeight: 1.6, color: 'var(--muted)' }}>{s.d}</p>
          </Reveal>
        ))}
      </div>
    </section>
  )
}

function BeforeScene({ k }: { k: ExKey }) {
  if (k === 'podcast') return (
    <>
      <div className="blob" style={{ left: '14%', bottom: '-8%', width: '30%', aspectRatio: '1/0.75', borderRadius: '50% 50% 0 0', background: '#3A3A41' }} />
      <div className="blob" style={{ left: '21%', bottom: '30%', width: '16%', aspectRatio: '1', background: '#4A4A52' }} />
      <div className="blob" style={{ right: '14%', bottom: '-8%', width: '30%', aspectRatio: '1/0.75', borderRadius: '50% 50% 0 0', background: '#3A3A41' }} />
      <div className="blob" style={{ right: '21%', bottom: '30%', width: '16%', aspectRatio: '1', background: '#4A4A52' }} />
      <div className="person" style={{ left: '40%', bottom: 0, width: '2%', height: '34%', background: '#55555D' }} />
      <div className="person" style={{ left: '38.5%', bottom: '32%', width: '5%', aspectRatio: '1/1.4', borderRadius: 999, background: '#6A6A72' }} />
      <div className="person" style={{ right: '40%', bottom: 0, width: '2%', height: '34%', background: '#55555D' }} />
      <div className="person" style={{ right: '38.5%', bottom: '32%', width: '5%', aspectRatio: '1/1.4', borderRadius: 999, background: '#6A6A72' }} />
    </>
  )
  if (k === 'webinar') return (
    <>
      <div className="person" style={{ left: '6%', top: '10%', width: '64%', height: '80%', borderRadius: 10, background: '#EDEDE8', display: 'flex', flexDirection: 'column', gap: 10, padding: '6%' }}>
        <div style={{ width: '70%', height: '14%', borderRadius: 4, background: '#BDBDB5' }} />
        <div style={{ width: '90%', height: '6%', borderRadius: 3, background: '#D3D3CB' }} />
        <div style={{ width: '80%', height: '6%', borderRadius: 3, background: '#D3D3CB' }} />
        <div style={{ width: '60%', height: '6%', borderRadius: 3, background: '#D3D3CB' }} />
      </div>
      <div className="person" style={{ right: '6%', top: '10%', width: '22%', aspectRatio: '1', borderRadius: 12, overflow: 'hidden', background: '#34343B' }}>
        <div className="blob" style={{ left: '50%', bottom: '-10%', transform: 'translateX(-50%)', width: '80%', aspectRatio: '1/0.75', borderRadius: '50% 50% 0 0', background: '#4A4A52' }} />
        <div className="blob" style={{ left: '50%', bottom: '40%', transform: 'translateX(-50%)', width: '36%', aspectRatio: '1', background: '#5A5A62' }} />
      </div>
    </>
  )
  return (
    <>
      <div className="person" style={{ left: '4%', top: '6%', width: '44%', height: '88%', borderRadius: 12, overflow: 'hidden', background: '#303036' }}>
        <div className="blob" style={{ left: '50%', bottom: '-8%', transform: 'translateX(-50%)', width: '70%', aspectRatio: '1/0.75', borderRadius: '50% 50% 0 0', background: '#42424A' }} />
        <div className="blob" style={{ left: '50%', bottom: '36%', transform: 'translateX(-50%)', width: '32%', aspectRatio: '1', background: '#52525A' }} />
      </div>
      <div className="person" style={{ right: '4%', top: '6%', width: '44%', display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 8 }}>
        {[0, 1, 2, 3].map((i) => <div key={i} style={{ aspectRatio: '4/3', borderRadius: 10, background: '#303036' }} />)}
      </div>
    </>
  )
}

function BeforeAfter() {
  const [tab, setTab] = useState<ExKey>('podcast')
  const ex = examples[tab]
  const tabs: [ExKey, string][] = [['podcast', 'Podcast'], ['webinar', 'Webinar'], ['coaching', 'Coaching call']]
  return (
    <section id="examples" className="wrap section stack" style={{ gap: 40 }}>
      <Reveal style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'flex-end', gap: 24 }}>
        <div className="stack" style={{ gap: 14, maxWidth: 640 }}>
          <div className="eyebrow">Before &amp; after</div>
          <h2 className="display h2">From an hour of talking to clips people finish</h2>
        </div>
        <div role="tablist" aria-label="Example type" className="seg">
          {tabs.map(([id, label]) => (
            <button key={id} type="button" role="tab" aria-selected={tab === id} onClick={() => setTab(id)}>{label}</button>
          ))}
        </div>
      </Reveal>
      <Reveal key={tab} className="fade-in" style={{ display: 'flex', flexWrap: 'wrap', gap: 20, alignItems: 'stretch' }}>
        <div className="card stack" style={{ flex: '1 1 520px', minWidth: 0, borderRadius: 28, padding: 24, gap: 18 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
            <span style={{ display: 'inline-flex', padding: '6px 12px', borderRadius: 999, background: 'var(--bg-2)', fontSize: 13, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '.06em' }}>Before</span>
            <span style={{ fontSize: 14, color: 'var(--muted-2)' }}>{ex.meta}</span>
          </div>
          <div style={{ position: 'relative', aspectRatio: '16/9', borderRadius: 18, overflow: 'hidden', background: '#26262B' }}>
            <BeforeScene k={tab} />
            <div style={{ position: 'absolute', left: 12, right: 12, bottom: 12, display: 'flex', alignItems: 'center', gap: 10, color: '#fff', fontSize: 12, fontWeight: 600 }}>
              <svg width="14" height="14" viewBox="0 0 24 24" fill="#fff" aria-hidden="true"><path d="M7 4l13 8-13 8z" /></svg>
              <span>{ex.at}</span>
              <div style={{ flex: 1, height: 3, borderRadius: 3, background: 'rgba(255,255,255,.25)' }}><div style={{ width: ex.pos, height: '100%', borderRadius: 3, background: ACCENT, transition: 'width .6s var(--ease)' }} /></div>
              <span>{ex.dur}</span>
            </div>
          </div>
          <div>
            <div style={{ fontFamily: 'var(--display)', fontWeight: 700, fontSize: 20, letterSpacing: '-0.02em' }}>{ex.title}</div>
            <div style={{ marginTop: 6, fontSize: 15, lineHeight: 1.55, color: 'var(--muted)' }}>{ex.note}</div>
          </div>
        </div>
        <div className="card-dark stack" style={{ flex: '1 1 520px', minWidth: 0, padding: 24, gap: 18 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
            <span style={{ display: 'inline-flex', padding: '6px 12px', borderRadius: 999, background: ACCENT, color: 'var(--ink)', fontSize: 13, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '.06em' }}>After</span>
            <span style={{ fontSize: 14, color: '#B4B4BC' }}>3 of the clips we cut</span>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 12 }}>
            {ex.clips.map((e: any, i: number) => (
              <div key={i} className="vclip" style={{ background: e.bg, borderRadius: 16 }}>
                <div className="blob" style={{ left: '50%', bottom: '-6%', transform: 'translateX(-50%)', width: '82%', aspectRatio: '1/0.8', borderRadius: '50% 50% 0 0', background: '#3A3A42' }} />
                <div className="blob" style={{ left: '50%', bottom: '26%', transform: 'translateX(-50%)', width: '38%', aspectRatio: '1', background: '#4B4B53' }} />
                <div style={{ position: 'absolute', top: 10, left: 10, right: 10, fontFamily: 'var(--display)', fontWeight: 700, fontSize: 'clamp(12px, 1.2vw, 16px)', lineHeight: 1.1 }}>{e.hook}</div>
                <div style={{ position: 'absolute', left: 6, right: 6, bottom: '18%', textAlign: 'center', fontWeight: 800, fontSize: 'clamp(10px, 1vw, 13px)', lineHeight: 1.5, textTransform: 'uppercase', textShadow: '0 2px 10px rgba(0,0,0,.6)' }}>{e.pre} <span className="hl" style={{ padding: '1px 5px', borderRadius: 5 }}>{e.hl}</span></div>
                <div style={{ position: 'absolute', left: 10, bottom: 10, fontSize: 10, fontWeight: 600, padding: '3px 7px', borderRadius: 999, background: 'rgba(255,255,255,.16)' }}>{e.platform} · {e.len}</div>
              </div>
            ))}
          </div>
          <ul style={{ margin: 0, padding: 0, listStyle: 'none', display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '10px 20px', fontSize: 14, color: '#DADADF' }}>
            {['Hook pulled into the first 2 seconds', 'Pauses and filler words cut out', 'Word-by-word animated captions', 'Reframed to 9:16, every speaker in frame'].map((t) => (
              <li key={t} style={{ display: 'flex', gap: 8, alignItems: 'flex-start' }}><Icon.Check size={16} color={ACCENT} width={2.6} />{t}</li>
            ))}
          </ul>
        </div>
      </Reveal>
    </section>
  )
}

function Features() {
  const items = [
    { i: <Icon.Bolt size={28} width={1.8} />, t: 'A hook in the first seconds', d: 'We open on the strongest line and add a headline, so viewers know why to keep watching.' },
    { i: <Icon.Captions size={28} width={1.8} />, t: 'Animated captions', d: "Word-by-word captions with key words highlighted. Most people watch on mute — they'll still follow." },
    { i: <Icon.Scissors size={28} width={1.8} />, t: 'Clean cuts, tight pacing', d: "Dead air, ums and tangents come out. What's left moves fast without feeling chopped." },
    { i: <Icon.Zoom size={28} width={1.8} />, t: 'Vertical reframing', d: 'Every clip is reframed to 9:16 over a soft blurred backdrop, so no speaker gets cropped out.' },
    { i: <Icon.Sound size={28} width={1.8} />, t: 'Loudness evened out', d: 'Audio is normalised to platform loudness, so your clip never plays quieter than the one before it.' },
    { i: <Icon.Phone size={28} width={1.8} />, t: 'Ready for every platform', d: 'Exported for TikTok, Reels and Shorts with safe zones respected, plus a title and description to paste.' },
  ]
  return (
    <section className="wrap section stack" style={{ gap: 48 }}>
      <Reveal className="stack" style={{ gap: 14, maxWidth: 720 }}>
        <div className="eyebrow">In every clip</div>
        <h2 className="display h2">Edited to stop the scroll</h2>
      </Reveal>
      <Reveal className="feature-grid">
        {items.map((x) => <div key={x.t}>{x.i}<h3>{x.t}</h3><p>{x.d}</p></div>)}
      </Reveal>
    </section>
  )
}

function Band() {
  return (
    <section className="wrap section">
      <Reveal className="card-dark" style={{ borderRadius: 36, padding: 'clamp(28px, 5vw, 64px)', display: 'flex', flexWrap: 'wrap', gap: 48, alignItems: 'center' }}>
        <div className="stack" style={{ flex: '1 1 380px', minWidth: 0, gap: 22 }}>
          <h2 className="display" style={{ fontSize: 'clamp(36px, 4.4vw, 56px)' }}>Keep making the long stuff. <span className="accent">We'll handle the shorts.</span></h2>
          <p style={{ margin: 0, fontSize: 17, lineHeight: 1.6, color: '#C8C8CE' }}>Your best ideas already live in your episodes. Clipping them yourself means hours of scrubbing timelines, typing captions and resizing for every app. Hand that part to our AI and spend the time on your next recording.</p>
          <ul style={{ margin: 0, padding: 0, listStyle: 'none', display: 'flex', flexDirection: 'column', gap: 12, fontSize: 16 }}>
            {['No more scrubbing through hours of footage', 'No more typing and timing captions', 'No more guessing what to post on Thursday'].map((t) => (
              <li key={t} style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
                <span style={{ display: 'inline-flex', width: 28, height: 28, flex: 'none', borderRadius: 999, alignItems: 'center', justifyContent: 'center', background: '#2A2A30' }}><Icon.X size={14} color="#fff" width={2.6} /></span>{t}
              </li>
            ))}
          </ul>
        </div>
        <div className="stack" style={{ flex: '1 1 420px', minWidth: 0, gap: 14 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 14, color: '#B4B4BC' }}><span>Your week, from one episode</span><span>7 posts</span></div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(64px, 1fr))', gap: 8 }}>
            {week.map((w, i) => (
              <Reveal key={w.day} delay={i * 70} className="stack" style={{ gap: 8 }}>
                <div style={{ fontSize: 12, fontWeight: 700, textAlign: 'center', color: '#DADADF' }}>{w.day}</div>
                <div style={{ position: 'relative', aspectRatio: '9/16', borderRadius: 10, overflow: 'hidden', background: w.bg }}>
                  <div className="blob" style={{ left: '50%', bottom: '-6%', transform: 'translateX(-50%)', width: '80%', aspectRatio: '1/0.8', borderRadius: '50% 50% 0 0', background: w.fg }} />
                  <div className="blob" style={{ left: '50%', bottom: '26%', transform: 'translateX(-50%)', width: '36%', aspectRatio: '1', background: w.fg }} />
                  <div style={{ position: 'absolute', left: '12%', right: '12%', bottom: '18%', height: '7%', borderRadius: 3, background: ACCENT }} />
                </div>
                <div style={{ fontSize: 11, textAlign: 'center', color: '#B4B4BC' }}>{w.platform}</div>
              </Reveal>
            ))}
          </div>
        </div>
      </Reveal>
    </section>
  )
}

function Pricing() {
  return (
    <section id="pricing" className="wrap section stack" style={{ gap: 48 }}>
      <Reveal className="stack" style={{ gap: 14, alignItems: 'center', textAlign: 'center' }}>
        <div className="eyebrow">Pricing</div>
        <h2 className="display h2">Every plan is free</h2>
        <p className="lead" style={{ maxWidth: 560 }}>No card, no contract, no catch. Pick how many clips you want from each video.</p>
      </Reveal>
      <div className="grid-auto" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(290px, 1fr))', alignItems: 'stretch' }}>
        {PLANS.map((p, i) => (
          <Reveal key={p.id} delay={i * 100} className={'price-card' + (p.popular ? ' featured' : '')}>
            {p.popular && <div className="badge">Most popular</div>}
            <div className="stack" style={{ gap: 6 }}>
              <h3>{p.name}</h3>
              <p style={{ margin: 0, fontSize: 15, color: 'var(--muted-2)' }}>{p.tagline}</p>
            </div>
            <div style={{ display: 'flex', alignItems: 'baseline', gap: 6 }}><span className="price">Free</span><span style={{ fontSize: 15, color: 'var(--muted-2)' }}>€0/month</span></div>
            <div className="per-row"><span style={{ fontWeight: 700 }}>{p.clips} clips</span><span style={{ color: 'var(--muted-2)' }}>per video</span></div>
            <ul className="check-list" style={{ flex: 1 }}>
              {p.plus && <li style={{ fontWeight: 600 }}><Icon.Check size={18} />{p.plus}</li>}
              {p.features.map((f) => <li key={f}><Icon.Check size={18} />{f}</li>)}
            </ul>
            <Link to={`/order?plan=${p.id}`} className={'btn btn-block ' + (p.popular ? 'btn-dark' : 'btn-outline')} style={{ minHeight: 52, fontSize: 16 }}>Choose {p.name}</Link>
          </Reveal>
        ))}
      </div>
      <p style={{ margin: 0, textAlign: 'center', fontSize: 14, color: 'var(--muted-2)' }}>No payment details needed. Most videos are ready in under 5 minutes; very long recordings take a little longer.</p>
    </section>
  )
}

function Testimonials() {
  const q = [
    { t: 'I record one episode a week and now I have something to post every day. I haven\'t opened an editing app in months.', r: 'Business podcast host' },
    { t: 'They found moments in my webinars I\'d forgotten I even said. The hooks are better than anything I\'d write myself.', r: 'Online fitness coach' },
    { t: 'Free, done in minutes, and the clips look like we hired an in-house editor.', r: 'Local business owner' },
  ]
  return (
    <section className="wrap section stack" style={{ gap: 40 }}>
      <Reveal style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'flex-end', gap: 16 }}>
        <h2 className="display h2" style={{ maxWidth: 640 }}>Creators who stopped editing</h2>
        <span style={{ fontSize: 13, fontWeight: 600, padding: '6px 12px', borderRadius: 999, border: '1px dashed #8A8A92', color: 'var(--muted)' }}>Sample quotes — replace with real client testimonials</span>
      </Reveal>
      <div className="grid-auto" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))' }}>
        {q.map((x, i) => (
          <Reveal as="figure" key={i} delay={i * 100} className="card" style={{ margin: 0, padding: 32, display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: 28 }}>
            <blockquote style={{ margin: 0, fontFamily: 'var(--display)', fontWeight: 600, fontSize: 21, lineHeight: 1.35, letterSpacing: '-0.015em' }}>“{x.t}”</blockquote>
            <figcaption style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
              <span style={{ display: 'inline-flex', width: 44, height: 44, borderRadius: 999, background: 'var(--bg-2)', alignItems: 'center', justifyContent: 'center', fontWeight: 700, color: 'var(--muted-2)' }}>?</span>
              <span className="stack"><span style={{ fontWeight: 600, fontSize: 15 }}>[Client name]</span><span style={{ fontSize: 14, color: 'var(--muted-2)' }}>{x.r}</span></span>
            </figcaption>
          </Reveal>
        ))}
      </div>
    </section>
  )
}

function Faq() {
  const [open, setOpen] = useState(0)
  return (
    <section id="faq" className="wrap section" style={{ display: 'flex', flexWrap: 'wrap', gap: 48 }}>
      <Reveal className="stack" style={{ flex: '1 1 320px', gap: 14 }}>
        <div className="eyebrow">FAQ</div>
        <h2 className="display h2">Questions, answered</h2>
        <p style={{ margin: 0, fontSize: 16, lineHeight: 1.6, color: 'var(--muted)' }}>Something else? <Link to="/contact">Send us a message</Link>.</p>
      </Reveal>
      <Reveal className="stack" style={{ flex: '2 1 560px', minWidth: 0, borderTop: '1px solid var(--line-2)' }}>
        {faqs.map((f, i) => (
          <div key={f.q} className="faq-item" data-open={open === i}>
            <button type="button" aria-expanded={open === i} aria-controls={`faq-${i}`} onClick={() => setOpen(open === i ? -1 : i)}>
              <span>{f.q}</span><Icon.Plus size={20} className="plus" />
            </button>
            <div className="faq-body" id={`faq-${i}`}><div><p>{f.a}</p></div></div>
          </div>
        ))}
      </Reveal>
    </section>
  )
}

function FinalCta() {
  return (
    <section className="wrap" style={{ paddingBottom: 80 }}>
      <Reveal style={{ background: ACCENT, borderRadius: 36, padding: 'clamp(36px, 6vw, 80px)', display: 'flex', flexDirection: 'column', alignItems: 'center', textAlign: 'center', gap: 24, color: 'var(--ink)', position: 'relative', overflow: 'hidden' }}>
        <h2 className="display" style={{ fontSize: 'clamp(40px, 6vw, 80px)', lineHeight: 0.95, letterSpacing: '-0.045em', maxWidth: 900 }}>Your next upload is a week of content.</h2>
        <p style={{ margin: 0, fontSize: 18, lineHeight: 1.55, maxWidth: 520 }}>Send us one video. Get your clips back in minutes, ready to post.</p>
        <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: 12 }}>
          <Link to="/order" className="btn btn-dark btn-lg">Get my first clips <Icon.Arrow size={18} /></Link>
          <a href="#pricing" className="btn btn-outline btn-lg">See plans</a>
        </div>
      </Reveal>
    </section>
  )
}

export default function Home() {
  useTitle('')
  const loc = useLocation()
  useEffect(() => {
    if (loc.hash) {
      const el = document.getElementById(loc.hash.slice(1))
      if (el) setTimeout(() => el.scrollIntoView({ behavior: 'smooth' }), 60)
    }
  }, [loc.hash])
  return (
    <div>
      <Nav />
      <main>
        <Hero />
        <Gallery />
        <WeekBoard />
        <How />
        <BeforeAfter />
        <Features />
        <Band />
        <Pricing />
        <Testimonials />
        <Faq />
        <FinalCta />
      </main>
      <Footer />
    </div>
  )
}
