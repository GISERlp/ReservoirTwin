import type { TwinStyleFamily, TwinStyleReviewStatus } from '@twin-ui'

export type StudioFamilyId = TwinStyleFamily

export type StudioCategoryId =
  | 'overview'
  | 'guides'
  | 'layouts'
  | 'headers'
  | 'panels'
  | 'decorations'
  | 'controls'
  | 'metrics'
  | 'charts'
  | 'tables'
  | 'gis'
  | 'timeline'
  | 'spatial'
  | 'motion'
  | 'themes'

export type StudioComponentCategoryId = Exclude<StudioCategoryId, 'overview' | 'guides'>

export type StudioPreviewBackdrop =
  | 'workspace-gray'
  | 'paper-white'
  | 'light-vector'
  | 'dark-contrast'
  | 'deep-console'
  | 'grid-radar'

export interface StudioPropSpec {
  name: string
  type: string
  defaultVal: string
  desc: string
}

export interface StudioEventSpec {
  name: string
  payload: string
  desc: string
}

export interface StudioSlotSpec {
  name: string
  desc: string
}

export interface StudioVariantSpec {
  code: string
  name: string
  description?: string
  experimental?: boolean
}

export interface StudioComponentApiDoc {
  component: string
  summary: string
  useCases: readonly string[]
  propsTable: readonly StudioPropSpec[]
  eventsTable: readonly StudioEventSpec[]
  slotsTable: readonly StudioSlotSpec[]
  typeDecls: readonly string[]
  restrictions: readonly string[]
  snippet: string
  fullSfc: string
}

export interface StudioComponentEntry {
  slug: string
  family: StudioFamilyId
  category: StudioComponentCategoryId
  name: string
  component: string
  summary: string
  useCases: readonly string[]
  reviewStatus: TwinStyleReviewStatus
  compatibleFamilies: readonly StudioFamilyId[]
  compatibleThemes: string | readonly string[]
  variants: readonly StudioVariantSpec[]
  counterpartSlug?: string
  searchKeywords: readonly string[]
  api: StudioComponentApiDoc
}

export interface StudioCategoryMeta {
  id: StudioCategoryId
  group: 'start' | 'structure' | 'data' | 'spatial' | 'system'
  groupLabel: string
  label: string
  shortDesc: Record<StudioFamilyId, string>
  legacyTestId?: string
}

export interface StudioFamilyMeta {
  id: StudioFamilyId
  name: string
  cnLabel: string
  tagline: string
  description: string
  scenarios: readonly string[]
  defaultTheme: string
  defaultBackdrop: StudioPreviewBackdrop
}

export interface StudioSearchHit {
  id: string
  kind: 'component' | 'chart' | 'category'
  family: StudioFamilyId
  category: StudioCategoryId
  componentSlug?: string
  title: string
  subtitle: string
  badge: string
  routePath: string
  score: number
}
