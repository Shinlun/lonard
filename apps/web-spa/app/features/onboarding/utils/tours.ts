export type TourId = 'home' | 'timeline' | 'members' | 'genealogy' | 'profile'

export interface TourStepDefinition {
  /** CSS selector of the highlighted element. No selector means a centered popover. */
  target?: string
  /** i18n key under `onboarding.<tourId>.steps` (title and description). */
  key: string
  /** Blocks clicks on the highlighted element, when using it would remove it from the page. */
  isInteractionDisabled?: boolean
}

export function tourTarget(name: string) {
  return `[data-tour="${name}"]`
}

/** Minimal width (px) of the Tailwind `lg` breakpoint, below which the sidebar is hidden. */
export const LG_BREAKPOINT = 1024

export function getHomeTourSteps(isDesktop: boolean): TourStepDefinition[] {
  return [
    { key: 'welcome' },
    ...(isDesktop
      ? [
          { key: 'timeline', target: tourTarget('menu-timeline') },
          { key: 'calendar', target: tourTarget('menu-calendar') },
          { key: 'members', target: tourTarget('menu-members') },
          { key: 'genealogy', target: tourTarget('menu-genealogy') },
        ]
      : [{ key: 'menu', target: tourTarget('menu-button') }]),
    { key: 'notifications', target: tourTarget('notifications') },
    { key: 'user-menu', target: tourTarget('user-menu') },
    // Skipped when the assistant is not available: its button is not rendered then.
    { key: 'assistant', target: tourTarget('assistant'), isInteractionDisabled: true },
  ]
}

export const TOUR_STEPS: Record<Exclude<TourId, 'home'>, TourStepDefinition[]> = {
  timeline: [
    { key: 'publish', target: tourTarget('timeline-publish') },
    { key: 'search', target: tourTarget('timeline-search') },
  ],
  members: [
    { key: 'search', target: tourTarget('members-search') },
    { key: 'create', target: tourTarget('members-create') },
  ],
  genealogy: [
    { key: 'root', target: tourTarget('genealogy-root') },
    { key: 'tree', target: tourTarget('genealogy-tree') },
  ],
  profile: [
    { key: 'photo', target: tourTarget('profile-photo') },
    { key: 'infos', target: tourTarget('profile-infos') },
    { key: 'family', target: tourTarget('profile-family') },
  ],
}
