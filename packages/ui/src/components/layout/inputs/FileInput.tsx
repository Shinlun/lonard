import type { MediaSchema } from '@lonestone/openapi-generator'
import { Clapperboard, ImageUp, Loader2, Music } from 'lucide-react'
import { useRef } from 'react'
import { Button } from '../../primitives/button'
import { Input } from '../../primitives/input'

interface FileInputProps extends React.ComponentProps<typeof Input> {
  mediaType: MediaSchema['type']
  isUploading?: boolean
}

export function FileInput({ mediaType: type, isUploading = false, className, ...props }: FileInputProps) {
  const inputRef = useRef<HTMLInputElement>(null)

  return (
    <>
      <Input
        type="file"
        hidden
        accept={type === 'image' ? 'image/*' : type === 'video' ? 'video/*' : 'audio/*'}
        ref={inputRef}
        {...props}
      />
      <Button
        variant="ghost"
        size="icon"
        onClick={() => inputRef.current?.click()}
        disabled={isUploading}
        className={className}
      >
        {isUploading ? <Loader2 className="animate-spin" /> : type === 'image' ? <ImageUp /> : type === 'video' ? <Clapperboard /> : <Music />}
      </Button>
    </>
  )
}
