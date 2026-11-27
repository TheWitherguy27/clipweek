export type PlanId = 'starter' | 'growth' | 'pro'

export interface Plan {
  id: PlanId; name: string; price: number; clips: number; per: string;
  speed: string; hours: number; tagline: string; popular?: boolean; features: string[]; plus?: string
}

export const PLANS: Plan[] = [
  {
    id: 'starter', name: 'Starter', price: 0, clips: 5, per: 'Free', speed: 'Within 72 hours', hours: 72,
    tagline: 'Try short-form without the hassle',
    features: ['Up to 2 source videos a month', 'Hook, animated captions & zooms', 'Clips up to 60 seconds', '1 revision round per clip', 'Delivered within 72 hours'],
  },
  {
    id: 'growth', name: 'Growth', price: 0, clips: 12, per: 'Free', speed: 'Within 48 hours', hours: 48, popular: true,
    tagline: 'Post three times a week, every week', plus: 'Everything in Starter, plus:',
    features: ['Up to 4 source videos a month', 'Sound effects & B-roll', 'Captions styled to your brand', 'Post copy & hashtags for each clip', '2 revision rounds · delivered in 48 hours'],
  },
  {
    id: 'pro', name: 'Pro', price: 0, clips: 25, per: 'Free', speed: 'Within 24 hours', hours: 24,
    tagline: 'A fresh clip almost every day', plus: 'Everything in Growth, plus:',
    features: ['Unlimited source videos', 'Two hook versions for your top 5 clips', 'Suggested posting calendar', 'Your own dedicated editor', 'Priority delivery in 24 hours'],
  },
]

export const planById = (id: string) => PLANS.find((p) => p.id === id) || PLANS[1]


export const STATUS_LABEL: Record<string, string> = {
  new: 'Received',
  awaiting_payment: 'Awaiting payment',
  in_progress: 'Editing',
  delivered: 'Delivered',
  cancelled: 'Cancelled',
}

export const PLATFORM_LABEL: Record<string, string> = { tiktok: 'TikTok', reels: 'Reels', shorts: 'Shorts' }
export const STYLE_LABEL: Record<string, string> = { bold: 'Bold pop', clean: 'Clean', karaoke: 'Karaoke' }
export const LENGTH_LABEL: Record<string, string> = { short: 'Under 30 sec', mid: '30–60 sec', auto: 'Editor decides' }

export const priceLabel = (n: number) => (n === 0 ? 'Free' : `€${n}`)
