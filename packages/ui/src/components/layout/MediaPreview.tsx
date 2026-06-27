import type { MediaSchema, PostMediaSchema } from '@lonestone/openapi-generator'
import { cn } from '@lonestone/ui/lib/utils'
import { Music, Pause, Play, Plus } from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Button } from '../primitives/button'
import { CarouselOverlay } from './CarouselOverlay'

function formatDuration(durationInSeconds: number) {
  const duration = Math.round(durationInSeconds ?? 0)

  const hours = Math.floor(duration / 3600)
  const minutes = Math.floor((duration % 3600) / 60)
  const seconds = duration % 60

  let durationStr = ''

  if (hours > 0) {
    durationStr += `${hours.toString().padStart(2, '0')}:`
  }

  durationStr += `${minutes.toString().padStart(2, '0')}:`
  durationStr += `${seconds.toString().padStart(2, '0')}`

  return durationStr
}

interface MediaPreviewProps extends React.HTMLAttributes<HTMLDivElement> {
  medias: MediaSchema[] | PostMediaSchema[]
  size?: 'small' | 'default'
}

function MediaPreviewWrapper({ children, className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={
        cn(
          'w-60 max-w-full h-70 bg-background grid place-items-center',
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

type ImageMedia = Pick<MediaSchema, 'url' | 'thumbnailUrl' | 'mediumUrl' | 'width' | 'height'>

// Longest-edge constraints used by the API when generating the variants.
const THUMBNAIL_MAX_EDGE = 400
const MEDIUM_MAX_EDGE = 1280

/**
 * Builds a width-descriptor srcset from the available variants. Variant widths
 * are derived from the stored original dimensions so the browser can pick the
 * cheapest source that still covers the rendered size.
 */
function buildImageSrcSet(media: ImageMedia): string | undefined {
  if (!media.width || !media.height) {
    return undefined
  }

  const longestEdge = Math.max(media.width, media.height)
  const variantWidth = (maxEdge: number) => Math.round(media.width! * Math.min(1, maxEdge / longestEdge))

  const candidates = [
    media.thumbnailUrl ? `${media.thumbnailUrl} ${variantWidth(THUMBNAIL_MAX_EDGE)}w` : null,
    media.mediumUrl ? `${media.mediumUrl} ${variantWidth(MEDIUM_MAX_EDGE)}w` : null,
    `${media.url} ${media.width}w`,
  ].filter((candidate): candidate is string => candidate !== null)

  return candidates.length > 1 ? candidates.join(', ') : undefined
}

export function ImagePreview({ media, ...props }: { media: ImageMedia } & React.HTMLAttributes<HTMLDivElement>) {
  return (
    <MediaPreviewWrapper {...props}>
      <img
        src={media.thumbnailUrl ?? media.mediumUrl ?? media.url}
        srcSet={buildImageSrcSet(media)}
        sizes="(max-width: 768px) 50vw, 320px"
        alt="Image"
        loading="lazy"
        decoding="async"
        width={media.width ?? undefined}
        height={media.height ?? undefined}
        className="max-w-80 max-h-100 w-full h-full object-contain"
      />
    </MediaPreviewWrapper>
  )
}

export function VideoPreview({
  src,
  activeControls = true,
  size = 'default',
  isOverlay = false,
  className,
  ...props
}: {
  src: string
  activeControls?: boolean
  size?: 'small' | 'default' | 'large'
  isOverlay?: boolean
} & React.HTMLAttributes<HTMLDivElement>) {
  const ref = useRef<HTMLVideoElement>(null)
  const [isPlaying, setIsPlaying] = useState(false)

  const [controlsHidden, setControlsHidden] = useState(false)
  const hideTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  const HIDE_DELAY_MS = 2000

  const showControlsTemporarily = useCallback(() => {
    setControlsHidden(false)
    if (hideTimerRef.current) {
      clearTimeout(hideTimerRef.current)
    }
    if (isPlaying) {
      hideTimerRef.current = setTimeout(() => setControlsHidden(true), HIDE_DELAY_MS)
    }
  }, [isPlaying])

  useEffect(() => {
    if (isPlaying) {
      hideTimerRef.current = setTimeout(() => setControlsHidden(true), HIDE_DELAY_MS)
    }
    else {
      if (hideTimerRef.current) {
        clearTimeout(hideTimerRef.current)
      }
      // eslint-disable-next-line react-hooks-extra/no-direct-set-state-in-use-effect
      setControlsHidden(false)
    }
    return () => {
      if (hideTimerRef.current) {
        clearTimeout(hideTimerRef.current)
      }
    }
  }, [isPlaying])

  const handlePlay = useCallback(() => {
    if (!activeControls) {
      return
    }

    if (isPlaying) {
      ref.current?.pause()
      setIsPlaying(false)
    }
    else {
      ref.current?.play()
      setIsPlaying(true)
    }
  }, [activeControls, isPlaying])

  const handleKeyDown = useCallback((event: KeyboardEvent) => {
    if (event.code === 'Space') {
      handlePlay()
    }
  }, [handlePlay])

  const [remainingTime, setRemainingTime] = useState(0)

  useEffect(() => {
    const video = ref.current
    if (!video)
      return

    const updateDuration = () => {
      const d = video.duration - (video.currentTime ?? 0)
      if (!Number.isNaN(d) && d > 0) {
        // eslint-disable-next-line react-hooks-extra/no-direct-set-state-in-use-effect
        setRemainingTime(d)
      }
    }

    video.addEventListener('loadedmetadata', updateDuration)
    video.addEventListener('durationchange', updateDuration)
    video.addEventListener('timeupdate', updateDuration)

    document.addEventListener('keydown', handleKeyDown)

    updateDuration()

    return () => {
      video.removeEventListener('loadedmetadata', updateDuration)
      video.removeEventListener('durationchange', updateDuration)
      video.removeEventListener('timeupdate', updateDuration)

      document.removeEventListener('keydown', handleKeyDown)
    }
  }, [handleKeyDown])

  return (
    <MediaPreviewWrapper
      className={
        cn(
          'relative',
          size === 'small' && 'w-30 h-35',
          size === 'large' && 'w-full max-w-180 h-auto max-h-[90vh]',
          className,
        )
      }
      onPointerMove={showControlsTemporarily}
      onPointerDown={showControlsTemporarily}
      {...props}
    >
      <div className="relative w-full h-full">
        <div className="flex flex-col items-center justify-center w-full h-full gap-2">
          <video
            src={src}
            className={
              cn(
                'w-full h-auto max-w-full',
                size === 'large' ? 'max-h-[90vh]' : 'max-h-50',
                isOverlay ? 'bg-transparent' : 'bg-muted-foreground/10',
              )
            }
            ref={ref}
            preload="metadata"
            onEnded={() => setIsPlaying(false)}
            onLoadedMetadata={() => setRemainingTime(ref.current?.duration ?? 0)}
          />
        </div>
        <Button
          variant="ghost"
          onClick={handlePlay}
          className={cn(
            size === 'small' && 'hidden',
            'absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2',
            'bg-background rounded-full p-2 w-15 h-15',
            'opacity-80  hover:bg-background',
            activeControls && 'hover:opacity-100',
            size === 'large' && 'w-20 h-20',
            'text-foreground',
            (controlsHidden && isPlaying) && 'hidden',
          )}
        >
          {isPlaying
            ? (
                <Pause className={
                  cn(
                    '!w-8 !h-8',
                    size === 'large' && '!w-12 !h-12',
                  )
                }
                />
              )
            : (
                <Play className={
                  cn(
                    '!w-8 !h-8',
                    size === 'large' && '!w-12 !h-12',
                  )
                }
                />
              )}
        </Button>
      </div>
      <p
        className={cn(
          'absolute bottom-2 left-1/2 -translate-x-1/2',
          isOverlay ? 'text-white text-sm' : 'text-foreground text-xs ',
        )}
      >
        {formatDuration(remainingTime)}
      </p>
    </MediaPreviewWrapper>
  )
}

export function AudioPreview({
  src,
  activeControls = true,
  ...props
}: {
  src: string
  activeControls?: boolean
} & React.HTMLAttributes<HTMLDivElement>) {
  const ref = useRef<HTMLAudioElement>(null)
  const [isPlaying, setIsPlaying] = useState(false)

  const handlePlay = () => {
    if (!activeControls) {
      return
    }

    if (isPlaying) {
      ref.current?.pause()
      setIsPlaying(false)
    }
    else {
      ref.current?.play()
      setIsPlaying(true)
    }
  }

  const [remainingTime, setRemainingTime] = useState(0)

  useEffect(() => {
    const audio = ref.current
    if (!audio)
      return

    const updateDuration = () => {
      const d = audio.duration - (audio.currentTime ?? 0)
      if (!Number.isNaN(d) && d > 0) {
        // eslint-disable-next-line react-hooks-extra/no-direct-set-state-in-use-effect
        setRemainingTime(d)
      }
    }

    audio.addEventListener('loadedmetadata', updateDuration)
    audio.addEventListener('durationchange', updateDuration)
    audio.addEventListener('timeupdate', updateDuration)

    updateDuration()

    return () => {
      audio.removeEventListener('loadedmetadata', updateDuration)
      audio.removeEventListener('durationchange', updateDuration)
      audio.removeEventListener('timeupdate', updateDuration)
    }
  }, [])

  return (
    <MediaPreviewWrapper {...props}>
      <audio
        src={src}
        className="hidden"
        ref={ref}
        preload="metadata"
        onEnded={() => setIsPlaying(false)}
        onLoadedMetadata={() => setRemainingTime(ref.current?.duration ?? 0)}
      />
      <div className="flex flex-col items-center justify-center w-full h-full gap-2">
        <Music className="w-25 h-25" />
        <Button
          variant="ghost"
          onClick={handlePlay}
          className={
            cn(
              'w-15 h-15 p-2 rounded-full',
              !activeControls && 'hover:bg-transparent',
            )
          }
        >
          {isPlaying
            ? <Pause className="!w-10 !h-10" />
            : <Play className="!w-10 !h-10" />}
        </Button>
        <p className="text-xs text-foreground">{formatDuration(remainingTime)}</p>
      </div>
    </MediaPreviewWrapper>
  )
}

export default function MediaPreview({ medias, size = 'default', className, ...props }: MediaPreviewProps) {
  const displayedMedias = useMemo(() => {
    return medias.slice(0, 6)
  }, [medias])

  const remainingMediasCount = useMemo(() => {
    return medias.length - displayedMedias.length
  }, [medias, displayedMedias])

  const [isCarouselOpen, setIsCarouselOpen] = useState(false)
  const [selectedMediaId, setSelectedMediaId] = useState<string | undefined>(undefined)

  const handleMediaClick = useCallback((mediaId: string) => {
    setSelectedMediaId(mediaId)
    setIsCarouselOpen(true)
  }, [])

  const nbLines = Math.ceil(displayedMedias.length / 3)
  const xlGridCols = Math.ceil(displayedMedias.length / nbLines)

  return (
    <div
      className={
        cn(
          'margin-auto w-fit',
          'grid gap-px grid-cols-1 rounded-lg',
          'border border-foreground bg-foreground',
          'overflow-hidden',
          `md:grid-cols-${Math.min(displayedMedias.length, 2)}`,
          `xl:grid-cols-${Math.min(xlGridCols, 3)}`,
          className,
        )
      }
      {...props}
    >
      {(displayedMedias || []).map((media, index) => (
        <div key={media.id} className="relative">
          {remainingMediasCount > 0 && index === 5 && (
            <button
              type="button"
              className={
                cn(
                  'absolute top-0 left-0 z-10',
                  'flex items-center justify-center',
                  'w-full h-full',
                  'bg-background/90 text-5xl hover:text-primary hover:cursor-pointer',
                )
              }
              onClick={() => handleMediaClick(media.id)}
            >
              <Plus className="w-10 h-10" />
              {remainingMediasCount}
            </button>
          )}
          {media.type === 'image' && <ImagePreview media={media} onClick={() => handleMediaClick(media.id)} className={cn(size === 'small' && 'max-w-30 max-h-35')} />}
          {media.type === 'video' && <VideoPreview src={media.url} onClick={() => handleMediaClick(media.id)} activeControls={false} size={size} />}
          {media.type === 'audio' && <AudioPreview src={media.url} onClick={() => handleMediaClick(media.id)} activeControls={false} className={cn(size === 'small' && 'max-w-30 max-h-35')} />}
        </div>
      ))}

      {isCarouselOpen && <CarouselOverlay medias={medias} onClose={() => setIsCarouselOpen(false)} displayedMediaId={selectedMediaId} />}
    </div>
  )
}
