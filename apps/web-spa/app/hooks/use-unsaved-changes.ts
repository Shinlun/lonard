import { useEffect } from 'react'

/** Mounted forms with unsaved changes. Module state: any part of the app can check it before leaving the page. */
const unsavedForms = new Set<symbol>()

/**
 * Marks the page as having unsaved changes while `isDirty` is true (for example
 * `form.formState.isDirty`). Navigations that the user did not trigger themselves (the assistant)
 * ask before leaving such a page, see `hasUnsavedChanges`.
 */
export function useUnsavedChanges(isDirty: boolean) {
  useEffect(() => {
    if (!isDirty) {
      return
    }
    const key = Symbol('unsaved-form')
    unsavedForms.add(key)
    return () => {
      unsavedForms.delete(key)
    }
  }, [isDirty])
}

export function hasUnsavedChanges(): boolean {
  return unsavedForms.size > 0
}
