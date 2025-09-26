import { cn } from '@lonestone/ui/lib/utils'
import { useTranslation } from 'react-i18next'
import { formatDateWithTime } from '@/utils/date'
import TimelineDate from './timeline-date'

interface TimelineItemCardProps {
  date: Date
  children: React.ReactNode
  className?: string
  datePinClassName?: string
}

export default function TimelineItemCard({ date, children, className, datePinClassName }: TimelineItemCardProps) {
  return (
    <div className={cn('flex flex-col xl:flex-row gap-4 flex-start', className)}>
      <TimelineDate
        date={date}
        className={datePinClassName}
      />
      <div className="flex flex-col border border-muted-foreground rounded-md flex-1 bg-background">
        {children}
      </div>
    </div>
  )
}
