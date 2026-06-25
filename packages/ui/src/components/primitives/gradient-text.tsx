'use client'

import type { Transition } from 'motion/react'
import { cn } from '@lonestone/ui/lib/utils'
import { motion } from 'motion/react'

import * as React from 'react'

type GradientTextProps = React.ComponentProps<'span'> & {
  text: string
  gradient?: string
  neon?: boolean
  transition?: Transition
}

const defaultTransition: Transition = { duration: 3, repeat: Infinity, ease: 'linear' }

function GradientText({
  text,
  className,
  gradient = 'linear-gradient(90deg, var(--primary) 0%, color-mix(in oklab, var(--primary), white 15%) 20%, color-mix(in oklab, var(--primary), black 15%) 50%, color-mix(in oklab, var(--primary), white 15%) 80%, var(--primary) 100%)',
  neon = false,
  transition = defaultTransition,
  ...props
}: GradientTextProps) {
  const baseStyle: React.CSSProperties = {
    backgroundImage: gradient,
  }

  return (
    <span
      data-slot="gradient-text"
      className={cn('relative inline-block', className)}
      {...props}
    >
      <motion.span
        className="m-0 text-transparent bg-clip-text bg-[length:200%_100%]"
        style={baseStyle}
        animate={{ backgroundPositionX: ['0%', '200%'] }}
        transition={transition}
      >
        {text}
      </motion.span>

      {neon && (
        <motion.span
          className="m-0 absolute top-0 left-0 text-transparent bg-clip-text blur-[8px] mix-blend-plus-lighter bg-[length:200%_100%]"
          style={baseStyle}
          animate={{ backgroundPositionX: ['0%', '200%'] }}
          transition={transition}
        >
          {text}
        </motion.span>
      )}
    </span>
  )
}

export { GradientText, type GradientTextProps }
