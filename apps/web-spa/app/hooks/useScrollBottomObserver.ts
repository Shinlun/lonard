import { useEffect, useState } from 'react'

export function useScrollBottomObserver(
  ref: React.RefObject<Element | null>,
  options?: IntersectionObserverInit,
) {
  const [isAtBottom, setIsAtBottom] = useState(false)

  useEffect(() => {
    const element = ref.current
    if (!element)
      return

    const observer = new IntersectionObserver(
      ([entry]) => setIsAtBottom(entry.isIntersecting),
      options,
    )

    observer.observe(element)

    return () => observer.disconnect()
  }, [ref, options])

  return isAtBottom
}
