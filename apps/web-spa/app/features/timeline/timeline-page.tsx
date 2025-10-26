import type { PostSchema } from '@lonestone/openapi-generator'
import { Button } from '@lonestone/ui/components/primitives/button'
import { Clapperboard, Image, Music, PencilLine, Plus } from '@lonestone/ui/icons'
import { Fragment, useState } from 'react'
import { Trans, useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router'
import EventCard from './components/event-card'
import PostCard from './components/post-card'
import data from './data.json'
import PostCreateForm from './forms/post-create-form'

export default function TimelinePage() {
  const { t } = useTranslation('translation', { keyPrefix: 'timeline-page' })

  const navigate = useNavigate()

  const { items } = data

  const sortedItems = items.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())

  const [displayPostForm, setDisplayPostForm] = useState(false)

  const handlePostCreate = (post: PostSchema) => {
    navigate(`/posts/${post.id}`)
  }

  return (
    <div className="space-y-4">
      <h2 className="text-xl font-bold">{t('title')}</h2>

      <div className="flex max-w-336 mx-auto">
        <Button variant="ghost" className="h-10 flex-1 bg-muted-foreground/10 ml-44" onClick={() => setDisplayPostForm(true)}>
          <Plus />
          <Trans
            i18nKey="timeline-page.publish-event"
            components={{
              eventIcon: <PencilLine />,
              imageIcon: <Image />,
              videoIcon: <Clapperboard />,
              musicIcon: <Music />,
            }}
          />
        </Button>
      </div>
      <div className="flex flex-col gap-8 max-w-336 m-auto relative">
        <div className="absolute left-[9.45rem] top-10 bottom-0 w-px bg-primary/30 hidden xl:block" />
        {sortedItems.map(item => (
          <Fragment key={item.post?.id || item.event?.id}>
            { item.type === 'post' && <PostCard post={item.post} /> }
            { item.type === 'event' && <EventCard event={item.event} /> }
          </Fragment>
        ))}
      </div>

      {displayPostForm && <PostCreateForm onOpenChange={setDisplayPostForm} onPostCreate={handlePostCreate} open={displayPostForm} />}
    </div>
  )
}
