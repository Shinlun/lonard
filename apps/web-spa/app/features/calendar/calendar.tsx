import {
  createViewDay,
  createViewMonthAgenda,
  createViewMonthGrid,
  createViewWeek,
} from '@schedule-x/calendar'
import { createEventsServicePlugin } from '@schedule-x/events-service'
import { ScheduleXCalendar, useCalendarApp } from '@schedule-x/react'
import { useEffect, useState } from 'react'
import '@schedule-x/theme-shadcn/dist/index.css'
import 'temporal-polyfill/global'

export default function Calendar() {
  const [eventsService] = useState(() => createEventsServicePlugin())

  const calendar = useCalendarApp({
    views: [createViewDay(), createViewWeek(), createViewMonthGrid(), createViewMonthAgenda()],
    events: [
      {
        id: '1',
        title: 'Event 1',
        start: Temporal.PlainDate.from('2023-12-16'),
        end: Temporal.PlainDate.from('2023-12-16'),
      },
    ],
    plugins: [eventsService],
    theme: 'shadcn',
  })

  useEffect(() => {
    eventsService.getAll()
  }, [eventsService])

  return (
    <div className="w-full">
      <ScheduleXCalendar calendarApp={calendar} />
    </div>
  )
}
