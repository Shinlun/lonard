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

export { useColor, useColors }
