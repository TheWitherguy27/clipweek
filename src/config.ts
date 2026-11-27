export type PlanId = 'starter' | 'growth' | 'pro'

export interface Plan {
  id: PlanId; name: string; price: number; clips: number; per: string;
  speed: string; videos: number; remakes: number; tagline: string; popular?: boolean; features: string[]; plus?: string
}

export const PLANS: Plan[] = [
  {
    id: 'starter', name: 'Starter', price: 0, clips: 3, per: 'Free', speed: 'Usually under 5 minutes', videos: 1, remakes: 1,
    tagline: 'Try short-form without the hassle',
    features: ['3 clips per video', '1 video per order', 'Hook headline & animated captions', 'Pauses and filler words cut out', '1 free remake in another style'],
  },
  {
    id: 'growth', name: 'Growth', price: 0, clips: 6, per: 'Free', speed: 'Usually under 5 minutes', videos: 3, remakes: 3, popular: true,
    tagline: 'Post almost every day', plus: 'Everything in Starter, plus:',
    features: ['6 clips per video', 'Up to 3 videos per order', 'Title, description & hashtags per clip', 'Choose your clip length', '3 free remakes'],
  },
  {
    id: 'pro', name: 'Pro', price: 0, clips: 10, per: 'Free', speed: 'Usually under 5 minutes', videos: 10, remakes: 10,
    tagline: 'A month of content in one go', plus: 'Everything in Growth, plus:',
    features: ['10 clips per video', 'Up to 10 videos per order', 'Best for long podcasts & livestreams', '10 free remakes', 'First in the editing queue'],
  },
]

export const planById = (id: string) => PLANS.find((p) => p.id === id) || PLANS[1]


export const STATUS_LABEL: Record<string, string> = {
  new: 'Received',
  awaiting_payment: 'Awaiting payment',
  in_progress: 'Editing now',
  failed: 'Needs attention',
  delivered: 'Delivered',
  cancelled: 'Cancelled',
}

export const PLATFORM_LABEL: Record<string, string> = { tiktok: 'TikTok', reels: 'Reels', shorts: 'Shorts' }
export const STYLE_LABEL: Record<string, string> = { bold: 'Bold pop', clean: 'Clean', karaoke: 'Karaoke' }
export const LENGTH_LABEL: Record<string, string> = { short: 'Under 30 sec', mid: '30–60 sec', auto: 'AI decides' }

export const priceLabel = (n: number) => (n === 0 ? 'Free' : `€${n}`)
