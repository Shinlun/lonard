import type { MediaSchema, PostMediaSchema } from '@lonestone/openapi-generator'
import { ArrowLeft, ArrowRight, X } from '@lonestone/ui/icons'
import { cn } from '@lonestone/ui/lib/utils'
import { useCallback, useEffect, useState } from 'react'
import { Button } from '../primitives/button'
import { AudioPreview, VideoPreview } from './MediaPreview'

interface CarouselOverlayProps extends React.HTMLAttributes<HTMLDivElement> {
  medias: MediaSchema[] | PostMediaSchema[]
  onClose: () => void
  displayedMediaId?: string
}

export function CarouselOverlay({ medias, onClose, displayedMediaId, className, ...props }: CarouselOverlayProps) {
  const [selectedMedia, setSelectedMedia] = useState(
    displayedMediaId
      ? medias.find(media => media.id === displayedMediaId) || medias[0]
      : medias[0],
  )

  const hasNext = medias[medias.length - 1].id !== selectedMedia.id
  const hasPrev = medias[0].id !== selectedMedia.id

  const showNext = useCallback(() => {
    const currentIndex = medias.findIndex(media => media.id === selectedMedia.id)
    const nextIndex = Math.min(currentIndex + 1, medias.length - 1)
    setSelectedMedia(medias[nextIndex])
  }, [medias, selectedMedia.id])

  const showPrev = useCallback(() => {
    const currentIndex = medias.findIndex(media => media.id === selectedMedia.id)
    const prevIndex = Math.max(currentIndex - 1, 0)
    setSelectedMedia(medias[prevIndex])
  }, [medias, selectedMedia.id])

  const handleKeyDown = useCallback((event: KeyboardEvent) => {
    if (event.key === 'ArrowLeft') {
      showPrev()
    }
    else if (event.key === 'ArrowRight') {
      showNext()
    }
    else if (event.key === 'Escape') {
      onClose()
    }
  }, [onClose, showNext, showPrev])

  useEffect(() => {
    document.addEventListener('keydown', handleKeyDown)

    return () => {
      document.removeEventListener('keydown', handleKeyDown)
    }
  })

  const displayArrows = medias.length > 1

  return (
    <div
      className={
        cn(
          'fixed top-0 left-0 z-100 w-full h-full bg-black/90',
          'flex items-center justify-between gap-4',
          'px-4',
          className,
        )
      }
      {...props}
    >
      <Button
        variant="ghost"
        size="icon"
        className="absolute right-4 top-4 hover:bg-transparent text-white"
        onClick={onClose}
      >
        <X className="!w-8 !h-8" />
      </Button>

      {displayArrows
        && (
          <Button
            variant="ghost"
            size="icon"
            className="rounded-full text-white"
            disabled={!hasPrev}
            onClick={showPrev}
          >
            <ArrowLeft className="!w-6 !h-6" />
          </Button>
        )}

      <div className="flex-1 min-w-0 h-full flex items-center justify-center">
        {selectedMedia.type === 'image' && (
          <img
            src={selectedMedia.mediumUrl ?? selectedMedia.url}
            srcSet={selectedMedia.mediumUrl ? `${selectedMedia.mediumUrl} 1280w, ${selectedMedia.url} ${selectedMedia.width ?? 3000}w` : undefined}
            sizes="100vw"
            key={selectedMedia.id}
            decoding="async"
            width={selectedMedia.width ?? undefined}
            height={selectedMedia.height ?? undefined}
            className="max-w-full max-h-full object-contain"
          />
        )}
        {selectedMedia.type === 'video' && <VideoPreview src={selectedMedia.url} key={selectedMedia.id} size="large" className="bg-transparent" isOverlay />}
        {selectedMedia.type === 'audio' && <AudioPreview src={selectedMedia.url} key={selectedMedia.id} className="border border-primary rounded-md" />}
      </div>

      {displayArrows && (
        <Button
          variant="ghost"
          size="icon"
          className="rounded-full text-white"
          disabled={!hasNext}
          onClick={showNext}
        >
          <ArrowRight className="!w-6 !h-6" />
        </Button>
      )}
    </div>
  )
}
