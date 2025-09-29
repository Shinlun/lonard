import type { MediaSchema } from '@lonestone/openapi-generator'
import { cn } from '@lonestone/ui/lib/utils'
import { Music, Pause, Play } from 'lucide-react'
import { useMemo, useRef, useState } from 'react'
import { Fragment } from 'react/jsx-runtime'
import { Button } from '../primitives/button'

interface MediaPreviewProps extends React.HTMLAttributes<HTMLDivElement> {
  medias?: MediaSchema[]
}

function MediaPreviewWrapper({ children, className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={
        cn(
          'w-60 h-70 bg-background grid place-items-center',
          'overflow-hidden',
          className,
        )
      }
      {...props}
    >
      {children}
    </div>
  )
}

function ImagePreview({ src }: { src: string }) {
  return (
    <MediaPreviewWrapper>
      <img
        src={src}
        alt="Image"
        className="max-w-80 max-h-100 w-full h-full object-contain"
      />
    </MediaPreviewWrapper>
  )
}

function VideoPreview({ src }: { src: string }) {
  const ref = useRef<HTMLVideoElement>(null)
  const [isPlaying, setIsPlaying] = useState(false)

  const [displayControls, setDisplayControls] = useState(false)

  const handlePlay = () => {
    if (isPlaying) {
      ref.current?.pause()
      setIsPlaying(false)
    }
    else {
      ref.current?.play()
      setIsPlaying(true)
    }
  }

  return (
    <MediaPreviewWrapper
      className="relative"
      onMouseEnter={() => setDisplayControls(false)}
      onMouseLeave={() => setDisplayControls(true)}
    >
      <video src={src} className="w-full h-full" ref={ref} onEnded={() => setIsPlaying(false)} />
      <Button
        variant="ghost"
        onClick={handlePlay}
        className={cn(
          'absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2',
          'bg-background rounded-full p-2 w-15 h-15',
          'opacity-80 hover:opacity-100 hover:bg-background',
          'text-foreground',
          (displayControls && isPlaying) && 'hidden',
        )}
      >
        {isPlaying
          ? <Pause className="!w-8 !h-8" />
          : <Play className="!w-8 !h-8" />}
      </Button>
    </MediaPreviewWrapper>
  )
}

function AudioPreview({ src }: { src: string }) {
  const ref = useRef<HTMLAudioElement>(null)
  const [isPlaying, setIsPlaying] = useState(false)

  const handlePlay = () => {
    if (isPlaying) {
      ref.current?.pause()
      setIsPlaying(false)
    }
    else {
      ref.current?.play()
      setIsPlaying(true)
    }
  }

  return (
    <MediaPreviewWrapper>
      <Music className="w-25 h-25" />
      <audio src={src} className="hidden" ref={ref} onEnded={() => setIsPlaying(false)} />
      <Button variant="ghost" onClick={handlePlay} className="w-15 h-15 p-2 rounded-full">
        {isPlaying
          ? <Pause className="!w-10 !h-10" />
          : <Play className="!w-10 !h-10" />}
      </Button>
    </MediaPreviewWrapper>
  )
}

export default function MediaPreview({ medias, className, ...props }: MediaPreviewProps) {
  const displayedMedias = useMemo(() => {
    return (medias || []).slice(0, 6)
  }, [medias])

  const remainingMediasCount = useMemo(() => {
    return (medias || []).length - displayedMedias.length
  }, [medias, displayedMedias])

  return (
    <div
      className={
        cn(
          'margin-auto w-fit',
          'grid gap-px grid-cols-1 rounded-lg',
          'border border-foreground bg-foreground',
          'overflow-hidden',
          `lg:grid-cols-${Math.min(displayedMedias.length, 2)}`,
          `xl:grid-cols-${Math.min(displayedMedias.length, 3)}`,
          className,
        )
      }
      {...props}
    >
      {(displayedMedias || []).map(media => (
        <Fragment key={media.id}>
          {media.type === 'image' && <ImagePreview src={media.url} />}
          {media.type === 'video' && <VideoPreview src={media.url} />}
          {media.type === 'audio' && <AudioPreview src={media.url} />}
        </Fragment>
      ))}
    </div>
  )
}
