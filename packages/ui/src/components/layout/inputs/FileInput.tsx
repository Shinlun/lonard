import type { MediaSchema } from '@lonestone/openapi-generator'
import { ArrowUpFromLine, Clapperboard, ImageUp, Loader2, Music } from 'lucide-react'
import { useMemo, useRef } from 'react'
import { Button } from '../../primitives/button'
import { Input } from '../../primitives/input'

interface FileInputProps extends React.ComponentProps<typeof Input> {
  mediaTypes: MediaSchema['type'][]
  isUploading?: boolean
}

export function FileInput({ mediaTypes, isUploading = false, className, children, ...props }: FileInputProps) {
  const inputRef = useRef<HTMLInputElement>(null)

  const accept = useMemo(() => {
    let accept = ''
    for (const type of mediaTypes) {
      accept += `${type}/*,`
    }
    return accept.slice(0, -1)
  }, [mediaTypes])

  const icon = useMemo(() => {
    if (mediaTypes.length === 1) {
      return mediaTypes[0] === 'image' ? <ImageUp /> : mediaTypes[0] === 'video' ? <Clapperboard /> : <Music />
    }
    return <ArrowUpFromLine />
  }, [mediaTypes])

  return (
    <>
      <Input
        type="file"
        hidden
        accept={accept}
        ref={inputRef}
        {...props}
      />
      <Button
        variant="ghost"
        size="icon"
        onClick={(e) => {
          e.preventDefault()
          e.stopPropagation()
          inputRef.current?.click()
        }}
        disabled={isUploading}
        className={className}
      >
        {isUploading ? <Loader2 className="animate-spin" /> : icon}
        {children}
      </Button>
    </>
  )
}
