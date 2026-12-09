/**
 * TwinUI Central Style & Review Status Registry
 * Tracks every component style variant's code, family, category, review status, and supported themes.
 * Statuses strictly separate automated QA from human visual approval:
 * - Candidate: Initial candidate implementation
 * - Reviewing: Ready for user visual review in TwinUI Studio
 * - Approved: Explicitly confirmed by human review
 * - Deprecated: Scheduled for removal
 */

import type { TwinStyleFamily } from '../themes/tokens'

export type TwinStyleReviewStatus = 'Candidate' | 'Reviewing' | 'Approved' | 'Deprecated'

export interface TwinStyleRegistryItem {
  code: string
  id: string
  component: string
  batch: string
  family?: TwinStyleFamily
  name: string
  category: string
  description: string
  themes: readonly string[]
  compatibility?: string
  status: TwinStyleReviewStatus
}

/** Four pure dark Industrial HUD themes (excludes legacy light-glass compatibility token). */
export const INDUSTRIAL_HUD_THEMES_LABEL = [
  'industrial-hud',
  'emerald-hydro',
  'tactical-amber',
  'dark-glass',
] as const

export const ALL_THEMES_LABEL = [
  'industrial-hud',
  'emerald-hydro',
  'tactical-amber',
  'dark-glass',
  'light-glass',
] as const

export const SCIENTIFIC_PRO_THEMES_LABEL = ['scientific-pro-blue'] as const

export const REVIEW_STATUS_META: Record<
  TwinStyleReviewStatus,
  { label: string; colorVar: string; tone: 'demo' | 'warning' | 'normal' | 'offline' }
> = {
  Candidate: { label: 'Candidate 候选', colorVar: 'var(--twin-color-highlight)', tone: 'demo' },
  Reviewing: { label: 'Reviewing 待确认', colorVar: 'var(--twin-color-warning)', tone: 'warning' },
  Approved: { label: 'Approved 已通过', colorVar: 'var(--twin-color-success)', tone: 'normal' },
  Deprecated: { label: 'Deprecated 计划废弃', colorVar: 'var(--twin-color-offline)', tone: 'offline' },
}
