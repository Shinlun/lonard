import { MemberGenderSchema } from '@lonestone/openapi-generator'
import { useMemo } from 'react'

function useColor(index: number): string {
  return useMemo(() => {
    return `oklch(0.73 0.18 ${75 * (index + 1)}.0)`
  }, [index])
}

function useColors(colorsCount: number): string[] {
  return useMemo(() => {
    return Array.from({ length: colorsCount }, (_, index) => {
      return `oklch(0.73 0.18 ${75 * (index + 2)}.0)`
    })
  }, [colorsCount])
}

function useGenderColors() {
  return useMemo(() => ({
    [MemberGenderSchema.FEMALE]: 'pink-300',
    [MemberGenderSchema.MALE]: 'blue-300',
    [MemberGenderSchema.OTHER]: 'purple-400',
    [MemberGenderSchema.UNKNOWN]: 'muted-foreground',
  }), [])
}

export { useColor, useColors, useGenderColors }
