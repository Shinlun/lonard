import { cn } from '@lonestone/ui/lib/utils'
import { useTranslation } from 'react-i18next'
import { formatDateWithTime } from '@/utils/date'

interface TimelineDateProps {
  date: Date
  className?: string
}

export default function TimelineDate({ date, className }: TimelineDateProps) {
  const { i18n } = useTranslation()

  return (
    <div className={cn(
      'flex flex-row-reverse xl:flex-row items-center xl:justify-end',
      'gap-2 xl:gap-4',
      'w-fit xl:w-40 h-fit relative',
      className,
    )}
    >
      <p className="text-sm text-muted-foreground flex-stretch ">{formatDateWithTime(date, i18n.language)}</p>

      <div className="relative flex items-center gap-0">
        <div className="absolute w-4 h-4 rounded-full bg-background" />

        <div className="w-4 h-4 rounded-full border border-primary bg-primary/10 flex items-center justify-center relative z-10">
          <div className="w-2 h-2 rounded-full bg-primary/50" />
        </div>

        <div className="h-px bg-muted-foreground w-4 absolute -right-4 hidden xl:block" />
      </div>
    </div>
  )
}
