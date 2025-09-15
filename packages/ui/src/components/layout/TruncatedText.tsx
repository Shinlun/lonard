import { useEffect, useRef, useState } from 'react'
import { Button } from '../primitives/button'
import { Tooltip, TooltipContent, TooltipTrigger } from '../primitives/tooltip'

export default function TruncatedText({ text }: { text: string }) {
  const textRef = useRef<HTMLParagraphElement>(null)

  const [isTruncated, setIsTruncated] = useState(false)

  useEffect(() => {
    const checkTruncation = () => {
      const el = textRef.current

      if (!el)
        return

      const truncated = el.scrollWidth > el.clientWidth
      // eslint-disable-next-line react-hooks-extra/no-direct-set-state-in-use-effect
      setIsTruncated(prev => prev !== truncated ? truncated : prev)
    }

    checkTruncation() // run once
    window.addEventListener('resize', checkTruncation) // update on resize
    return () => window.removeEventListener('resize', checkTruncation)
  }, [text])

  const textEl = (
    <span className="truncate hover:cursor-default" ref={textRef}>
      {text}
    </span>
  )

  if (!isTruncated) {
    return textEl
  }

  return (
    <Tooltip delayDuration={0}>
      <TooltipTrigger asChild>
        {textEl}
      </TooltipTrigger>
      <TooltipContent>
        <span>{text}</span>
      </TooltipContent>
    </Tooltip>
  )
}
