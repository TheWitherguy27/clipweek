export interface G { l1: string; l2: string; cp: string; ch: string; niche: string; platform: string; bg: string; hl: string; duo: boolean }

export const galleryA: G[] = [
  { l1: 'Stop', l2: 'saving', cp: 'do this', ch: 'instead', niche: 'Finance podcast', platform: 'Shorts', bg: '#2F5BFF', hl: '#FFD43B', duo: false },
  { l1: 'My worst', l2: 'client', cp: 'he paid me in', ch: 'pizza', niche: 'Agency founder', platform: 'TikTok', bg: '#F04A26', hl: '#FFE7A0', duo: false },
  { l1: 'Day 30', l2: 'results', cp: 'no gym', ch: 'needed', niche: 'Fitness coach', platform: 'Reels', bg: '#13A26B', hl: '#D9FF5B', duo: false },
  { l1: 'He said', l2: 'what?!', cp: 'I was not', ch: 'ready', niche: 'Comedy podcast', platform: 'TikTok', bg: '#8B5CF6', hl: '#FFD43B', duo: true },
  { l1: 'Sold in', l2: '4 days', cp: 'the secret was', ch: 'price', niche: 'Real estate', platform: 'Reels', bg: '#0EA5E9', hl: '#FFF3C4', duo: false },
  { l1: 'Nobody', l2: 'says this', cp: 'burnout is a', ch: 'signal', niche: 'Mindset coach', platform: 'Shorts', bg: '#26262B', hl: '#FF8A6B', duo: false },
  { l1: 'Cook', l2: 'this', cp: 'ten minutes', ch: 'tops', niche: 'Food creator', platform: 'Reels', bg: '#F59E0B', hl: '#FFFFFF', duo: false },
  { l1: 'The $0', l2: 'launch', cp: 'we had', ch: 'no ads', niche: 'Startup founder', platform: 'TikTok', bg: '#E0306A', hl: '#FFD43B', duo: true },
]
export const galleryB: G[] = [
  { l1: 'Watch', l2: 'till the end', cp: 'chat went', ch: 'wild', niche: 'Livestream', platform: 'Shorts', bg: '#4338CA', hl: '#7CF3FF', duo: false },
  { l1: 'Don’t', l2: 'do this', cp: 'your teeth', ch: 'hate it', niche: 'Dentist', platform: 'Reels', bg: '#0F766E', hl: '#FFD43B', duo: false },
  { l1: 'Best', l2: 'advice', cp: 'say no', ch: 'more', niche: 'Interview', platform: 'TikTok', bg: '#F97316', hl: '#FFF3C4', duo: true },
  { l1: 'We lost', l2: 'everything', cp: 'then came', ch: 'month 3', niche: 'Business podcast', platform: 'Shorts', bg: '#2B2B30', hl: '#FF8A6B', duo: false },
  { l1: 'Too', l2: 'expensive?', cp: 'here is the', ch: 'math', niche: 'Webinar', platform: 'Reels', bg: '#2F5BFF', hl: '#D9FF5B', duo: false },
  { l1: 'Hot', l2: 'take', cp: 'SEO is not', ch: 'dead', niche: 'Marketing podcast', platform: 'TikTok', bg: '#DC2626', hl: '#FFD43B', duo: true },
  { l1: 'Say this', l2: 'instead', cp: 'close the', ch: 'deal', niche: 'Sales coach', platform: 'Reels', bg: '#16A34A', hl: '#FFFFFF', duo: false },
  { l1: 'Live', l2: 'meltdown', cp: 'the wifi', ch: 'died', niche: 'Gaming stream', platform: 'Shorts', bg: '#7C3AED', hl: '#FFD43B', duo: false },
]

export const weekClips = [
  { day: 'Mon', time: '12:04', type: 'Hot take', platform: 'TikTok', hook: 'Stop posting every day.', pre: 'consistency is', hl: 'overrated', post: 'here is why', bg: '#1B1B1F' },
  { day: 'Tue', time: '24:31', type: 'Story', platform: 'Reels', hook: 'I lost my first client in 4 minutes', pre: 'and it was the', hl: 'best', post: 'thing ever', bg: '#25221F' },
  { day: 'Wed', time: '38:10', type: 'Funny', platform: 'Shorts', hook: 'The mic was on the whole time', pre: 'he', hl: 'heard', post: 'everything', bg: '#1E2227' },
  { day: 'Thu', time: '51:47', type: 'Quick tip', platform: 'TikTok', hook: 'Do this before you hit record', pre: 'write the', hl: 'last line', post: 'first', bg: '#221F26' },
  { day: 'Fri', time: '1:06:22', type: 'Debate', platform: 'Reels', hook: 'Your niche is too small', pre: 'nobody', hl: 'cares', post: 'about reach', bg: '#1F2420' },
]

export type ExKey = 'podcast' | 'webinar' | 'coaching'
export const examples: Record<ExKey, any> = {
  podcast: {
    meta: '16:9 · 2 speakers · no captions', at: '24:31', dur: '1:18:42', pos: '31%',
    title: 'Episode 142 — Pricing your first offer',
    note: 'A relaxed two-person conversation. Great ideas, but buried between long intros and tangents.',
    clips: [
      { hook: 'Never price by the hour', pre: 'charge for the', hl: 'outcome', platform: 'TikTok', len: '0:42', bg: '#1B1B1F' },
      { hook: 'My worst client ever', pre: 'he paid me', hl: 'in pizza', platform: 'Reels', len: '0:31', bg: '#25221F' },
      { hook: 'Raise prices this week', pre: 'nobody will', hl: 'leave', platform: 'Shorts', len: '0:55', bg: '#1E2227' },
    ],
  },
  webinar: {
    meta: '16:9 · slides + speaker cam', at: '18:02', dur: '52:10', pos: '35%',
    title: 'Live webinar — Emails that actually get opened',
    note: 'Mostly slides with a small camera bubble. Useful content, hard to watch on a phone.',
    clips: [
      { hook: 'The subject line rule', pre: 'under', hl: '5 words', platform: 'Reels', len: '0:38', bg: '#211F26' },
      { hook: 'Delete this from every email', pre: 'cut the', hl: 'intro', platform: 'TikTok', len: '0:27', bg: '#1B1B1F' },
      { hook: 'When to hit send', pre: 'it is not', hl: 'Monday', platform: 'Shorts', len: '0:44', bg: '#1F2420' },
    ],
  },
  coaching: {
    meta: 'Zoom recording · group call', at: '41:15', dur: '1:04:55', pos: '63%',
    title: 'Group coaching call #18 — Building habits',
    note: 'A Zoom grid with live Q&A. The coach gives real answers that deserve a bigger audience.',
    clips: [
      { hook: 'Motivation is a trap', pre: 'build the', hl: 'system', platform: 'TikTok', len: '0:48', bg: '#25221F' },
      { hook: 'She asked what I eat', pre: 'the answer is', hl: 'boring', platform: 'Reels', len: '0:33', bg: '#1E2227' },
      { hook: 'Two minutes is enough', pre: 'just', hl: 'start', platform: 'Shorts', len: '0:29', bg: '#1B1B1F' },
    ],
  },
}

export const week = [
  { day: 'Mon', platform: 'TikTok', bg: '#2A2A30', fg: '#3E3E46' },
  { day: 'Tue', platform: 'Reels', bg: '#2F2B27', fg: '#46413C' },
  { day: 'Wed', platform: 'Shorts', bg: '#272C31', fg: '#3C434A' },
  { day: 'Thu', platform: 'TikTok', bg: '#2C2832', fg: '#433E4A' },
  { day: 'Fri', platform: 'Reels', bg: '#28302A', fg: '#3E4840' },
  { day: 'Sat', platform: 'Shorts', bg: '#302A2A', fg: '#484040' },
  { day: 'Sun', platform: 'TikTok', bg: '#2A2D30', fg: '#40444A' },
]

export const faqs = [
  { q: 'What can I send you?', a: 'Any long-form recording: podcasts, webinars, interviews, livestreams, YouTube videos or Zoom calls. Paste a link from YouTube, Google Drive, Dropbox or Vimeo, or upload the file directly (up to 50 MB — for bigger files, share a link).' },
  { q: 'Is a person editing my video?', a: 'No — Clipweek is fully automatic. Our AI transcribes your video word by word, scores every possible moment for hooks, energy, questions and clean endings, and cuts the best ones. Pauses and filler words are removed and captions are burned in.' },
  { q: 'How fast will I get my clips?', a: 'Usually in under 5 minutes. Editing starts within seconds of your order; very long recordings (an hour or more) can take a little longer. Your order page updates by itself, so just keep it open.' },
  { q: 'What if I don’t like the clips?', a: 'Hit “Remake clips” on your order page and pick another caption style or clip length — new clips are cut automatically, again in minutes. Every plan includes free remakes.' },
  { q: 'How do I track my order?', a: 'After you order you get a private link to your order page. It shows live progress, and your finished clips appear there to download the moment they are ready. It is also saved under “My orders” on this device.' },
  { q: 'Do you post the clips for me?', a: 'We deliver vertical, ready-to-post files with captions burned in, plus a suggested title and description for each. You or your scheduling tool post them whenever suits you.' },
  { q: 'Is it really free?', a: 'Yes. Every plan is free — no card, no contract and no trial that turns into a bill. Just send a video.' },
]

export function bars(accent: string) {
  const segs = [[9, 14], [27, 32], [44, 49], [61, 66], [79, 84]]
  return Array.from({ length: 96 }, (_, i) => {
    const on = segs.some(([a, b]) => i >= a && i <= b)
    const h = 12 + Math.round(Math.abs(Math.sin(i * 0.9) * 26 + Math.sin(i * 0.37) * 20))
    return { h: Math.min(h, 60), c: on ? accent : '#D6D6CF' }
  })
}
