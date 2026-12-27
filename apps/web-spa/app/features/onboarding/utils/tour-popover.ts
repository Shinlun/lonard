import type { Config } from 'driver.js'
import { buttonVariants } from '@lonestone/ui/components/primitives/button'
import { cn } from '@lonestone/ui/lib/utils'

/*
 * driver.js builds the popover DOM itself. Its stylesheet is imported in the `components` layer
 * (packages/ui globals.css), so these Tailwind utilities win over it. They mirror the app dialogs.
 */

// The arrow is a bordered triangle: only the border on the popover side is coloured.
// driver.js rewrites the arrow className on each step, so the arrow is styled from the popover class.
export const TOUR_POPOVER_CLASS = cn(
  'lonard-tour min-w-72 max-w-sm rounded-lg border border-border bg-background p-6 text-foreground shadow-lg [font-family:inherit]',
  '[&_.driver-popover-arrow]:border-transparent',
  '[&_.driver-popover-arrow-side-left]:border-l-background',
  '[&_.driver-popover-arrow-side-right]:border-r-background',
  '[&_.driver-popover-arrow-side-top]:border-t-background',
  '[&_.driver-popover-arrow-side-bottom]:border-b-background',
)

const TITLE_CLASS = 'pr-6 text-lg font-semibold leading-none text-foreground [font-family:inherit]'
const DESCRIPTION_CLASS = 'mt-2 text-sm leading-5 text-muted-foreground [font-family:inherit]'
const PROGRESS_CLASS = 'text-sm text-muted-foreground [font-family:inherit]'
const FOOTER_CLASS = 'mt-4 gap-2'
const NAVIGATION_CLASS = 'gap-2'
// `border-0`, text-shadow and zoom reset what driver.css sets on its buttons.
const BUTTON_RESET_CLASS = 'ml-0 border-0 [text-shadow:none] [zoom:1] [font-family:inherit] leading-normal'
const CLOSE_CLASS = 'absolute right-4 top-4 flex size-4 items-center justify-center rounded-xs p-0 text-foreground opacity-70 transition-opacity hover:opacity-100 focus-visible:opacity-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background [&_svg]:size-4'
const CLOSE_ICON = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg>'

function addClasses(element: HTMLElement | undefined, className: string) {
  if (element) {
    element.className = cn(element.className, className)
  }
}

export const onTourPopoverRender: NonNullable<Config['onPopoverRender']> = (popover) => {
  addClasses(popover.title, TITLE_CLASS)
  addClasses(popover.description, DESCRIPTION_CLASS)
  addClasses(popover.progress, PROGRESS_CLASS)
  addClasses(popover.footer, FOOTER_CLASS)
  addClasses(popover.footerButtons, NAVIGATION_CLASS)
  addClasses(popover.previousButton, cn(buttonVariants({ variant: 'ghost' }), BUTTON_RESET_CLASS))
  addClasses(popover.nextButton, cn(buttonVariants({ variant: 'default' }), BUTTON_RESET_CLASS))
  addClasses(popover.closeButton, CLOSE_CLASS)
  popover.closeButton.innerHTML = CLOSE_ICON
}
