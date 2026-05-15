import type { UiPreferencesSchema } from '@lonestone/openapi-generator'

export type PrimaryColor = UiPreferencesSchema['primaryColor']

export const PRIMARY_COLOR_OKLCH: Record<PrimaryColor, string> = {
  emerald: 'oklch(0.73 0.18 150)',
  blue: 'oklch(0.65 0.18 250)',
  violet: 'oklch(0.65 0.20 295)',
  amber: 'oklch(0.78 0.16 75)',
  rose: 'oklch(0.68 0.20 15)',
}

export const PRIMARY_COLORS: PrimaryColor[] = ['emerald', 'blue', 'violet', 'amber', 'rose']

export const DEFAULT_PRIMARY_COLOR: PrimaryColor = 'emerald'
