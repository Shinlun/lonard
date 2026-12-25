import type { Driver, DriveStep } from 'driver.js'
import type { TourId, TourStepDefinition } from '../utils/tours'
import { driver } from 'driver.js'
import { useEffect, useRef } from 'react'
import { useTranslation } from 'react-i18next'
import { authClient } from '@/lib/auth-client'
import { useGetUiPreferences } from '@/queries/users'
import { useCompleteTour } from '../utils/onboarding-queries'
import { onTourPopoverRender, TOUR_POPOVER_CLASS } from '../utils/tour-popover'

// Only one tour runs at a time.
let activeDriver: Driver | null = null

const START_DELAY_MS = 400

/**
 * Starts a guided tour once the session, the UI preferences and the page data are ready.
 * Closing or finishing the tour completes only this tour; unmounting stops it without completing it.
 */
export function useTour(tourId: TourId, steps: TourStepDefinition[], options: { isReady?: boolean, isEnabled?: boolean } = {}) {
  const { isReady = true, isEnabled = true } = options
  const { t, i18n } = useTranslation('translation', { keyPrefix: 'onboarding' })
  const { data: sessionData } = authClient.useSession()
  const { data: uiPreferences } = useGetUiPreferences()
  const { mutate: completeTour } = useCompleteTour()

  // `completedTours` is undefined for a user without a linked member: no tour then.
  const completedTours = sessionData?.user?.completedTours
  const isCompleted = !completedTours || Boolean(completedTours[tourId])
  const isLanguageReady = Boolean(uiPreferences) && (!uiPreferences?.language || i18n.language === uiPreferences.language)
  const shouldStart = isEnabled && isReady && isLanguageReady && !isCompleted

  // Refs keep the effect from restarting the tour when these change identity.
  const stepsRef = useRef(steps)
  stepsRef.current = steps
  const tRef = useRef(t)
  tRef.current = t
  const completeRef = useRef(completeTour)
  completeRef.current = completeTour

  useEffect(() => {
    if (!shouldStart) {
      return
    }

    let instance: Driver | null = null
    const timer = window.setTimeout(() => {
      if (activeDriver) {
        return
      }

      const driveSteps: DriveStep[] = stepsRef.current
        .filter(step => !step.target || document.querySelector(step.target))
        .map(step => ({
          element: step.target,
          disableActiveInteraction: step.isInteractionDisabled,
          // Runs before the element is measured, so CSS can reveal an element hidden during tours.
          onHighlightStarted: () => {
            document.body.dataset.tourStep = step.key
          },
          popover: {
            title: tRef.current(`${tourId}.steps.${step.key}.title`),
            description: tRef.current(`${tourId}.steps.${step.key}.description`),
          },
        }))

      if (driveSteps.length === 0) {
        return
      }

      const finish = () => {
        completeRef.current(tourId)
        instance?.destroy()
      }

      instance = driver({
        steps: driveSteps,
        showProgress: true,
        allowClose: true,
        allowKeyboardControl: true,
        popoverClass: TOUR_POPOVER_CLASS,
        onPopoverRender: onTourPopoverRender,
        progressText: tRef.current('progress', { current: '{{current}}', total: '{{total}}' }),
        nextBtnText: tRef.current('next'),
        prevBtnText: tRef.current('previous'),
        doneBtnText: tRef.current('done'),
        onCloseClick: finish,
        onNextClick: () => {
          if (instance?.isLastStep()) {
            finish()
          }
          else {
            instance?.moveNext()
          }
        },
        onDestroyed: () => {
          delete document.body.dataset.tourStep
          if (activeDriver === instance) {
            activeDriver = null
          }
        },
      })
      activeDriver = instance
      instance.drive()
    }, START_DELAY_MS)

    return () => {
      window.clearTimeout(timer)
      // Destroying on unmount is not a completion.
      instance?.destroy()
    }
  }, [shouldStart, tourId])
}
