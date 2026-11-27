// Orders placed from this browser, so customers can find them again without an account.
export interface SavedOrder { id: string; token: string; plan: string; created: string }
const KEY = 'cw_orders'

export function savedOrders(): SavedOrder[] {
  try { return JSON.parse(localStorage.getItem(KEY) || '[]') } catch { return [] }
}
export function saveOrder(o: SavedOrder) {
  const list = savedOrders().filter((x) => x.id !== o.id)
  list.unshift(o)
  localStorage.setItem(KEY, JSON.stringify(list.slice(0, 50)))
}
export function forgetOrder(id: string) {
  localStorage.setItem(KEY, JSON.stringify(savedOrders().filter((x) => x.id !== id)))
}
export function trackPath(id: string, token: string) { return `/track/${id}?t=${token}` }
export function trackUrl(id: string, token: string) {
  return `${window.location.origin}${import.meta.env.BASE_URL.replace(/\/$/, '')}${trackPath(id, token)}`
}
export const shortId = (id: string) => id.slice(0, 8).toUpperCase()

export function detectProvider(url: string) {
  const u = url.toLowerCase()
  if (/youtu\.?be/.test(u)) return 'YouTube'
  if (u.includes('drive.google')) return 'Google Drive'
  if (u.includes('dropbox')) return 'Dropbox'
  if (u.includes('vimeo')) return 'Vimeo'
  if (u.includes('zoom.us')) return 'Zoom'
  if (u.includes('loom.com')) return 'Loom'
  if (u.includes('wetransfer') || u.includes('we.tl')) return 'WeTransfer'
  if (u.includes('onedrive') || u.includes('1drv')) return 'OneDrive'
  if (u.includes('twitch')) return 'Twitch'
  return 'Link'
}
export function youtubeId(url: string) {
  const m = url.match(/(?:youtu\.be\/|v=|\/shorts\/|\/live\/|\/embed\/)([\w-]{11})/)
  return m ? m[1] : null
}
export function normalizeUrl(raw: string): string | null {
  let v = raw.trim()
  if (!v) return null
  if (!/^https?:\/\//i.test(v)) v = 'https://' + v
  try {
    const u = new URL(v)
    if (!u.hostname.includes('.')) return null
    return u.toString()
  } catch { return null }
}
export function fmtBytes(n: number) {
  if (n < 1024 * 1024) return `${Math.max(1, Math.round(n / 1024))} KB`
  if (n < 1024 * 1024 * 1024) return `${(n / 1024 / 1024).toFixed(1)} MB`
  return `${(n / 1024 / 1024 / 1024).toFixed(2)} GB`
}
export function fmtDur(s: number) {
  if (!isFinite(s) || s <= 0) return ''
  s = Math.round(s)
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), sec = s % 60
  return h ? `${h}:${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')}` : `${m}:${String(sec).padStart(2, '0')}`
}
export function fmtDate(iso: string) {
  return new Date(iso).toLocaleString(undefined, { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })
}
