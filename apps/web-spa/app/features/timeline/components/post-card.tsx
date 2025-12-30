import type { PostSchema } from '@lonestone/openapi-generator'
import MarkdownViewer from '@lonestone/ui/components/layout/MarkdownViewer'
import MediaPreview from '@lonestone/ui/components/layout/MediaPreview'
import { Avatar, AvatarFallback, AvatarImage } from '@lonestone/ui/components/primitives/avatar'
import { Frown, Heart, MessageSquare, Smile, ThumbsUp } from '@lonestone/ui/icons'
import { useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import CounterButton from './counter-button'
import TimelineItemCard from './timeline-item-card'

// const medias = [{
//   id: '12345',
//   type: 'image',
//   url: 'https://picsum.photos/100/50',
//   createdAt: new Date('2021-01-01').toISOString(),
//   updatedAt: new Date('2021-01-01').toISOString(),
//   uploadedBy: '1',
// }, {
//   id: '23456',
//   type: 'image',
//   url: 'https://picsum.photos/200/300',
//   createdAt: new Date('2021-01-01').toISOString(),
//   updatedAt: new Date('2021-01-01').toISOString(),
//   uploadedBy: '1',
// }, {
//   id: '34567',
//   type: 'video',
//   url: 'https://www.w3schools.com/html/mov_bbb.mp4',
//   createdAt: new Date('2021-01-01').toISOString(),
//   updatedAt: new Date('2021-01-01'),
//   uploadedBy: '1',
// }, {
//   id: '45678',
//   type: 'audio',
//   url: 'https://www.w3schools.com/html/horse.mp3',
//   createdAt: new Date('2021-01-01').toISOString(),
//   updatedAt: new Date('2021-01-01').toISOString(),
//   uploadedBy: '1',
// }, {
//   id: '56789',
//   type: 'audio',
//   url: 'https://www.soundhelix.com/examples/mp3/SoundHelix-Song-1.mp3',
//   createdAt: new Date('2021-01-01').toISOString(),
//   updatedAt: new Date('2021-01-01').toISOString(),
//   uploadedBy: '1',
// }, {
//   id: '67890',
//   type: 'image',
//   url: 'https://picsum.photos/500/1300',
//   createdAt: new Date('2021-01-01').toISOString(),
//   updatedAt: new Date('2021-01-01').toISOString(),
//   uploadedBy: '1',
// }, {
//   id: '78901',
//   type: 'image',
//   url: 'https://dummyimage.com/500x300/cccccc/000000&text=Test+Image',
//   createdAt: new Date('2021-01-01').toISOString(),
//   updatedAt: new Date('2021-01-01'),
//   uploadedBy: '1',
// }, {
//   id: '89012',
//   type: 'video',
//   url: 'https://sample-videos.com/video321/mp4/720/big_buck_bunny_720p_1mb.mp4',
//   createdAt: new Date('2021-01-01').toISOString(),
//   updatedAt: new Date('2021-01-01').toISOString(),
//   uploadedBy: '1',
// }, {
//   id: '90123',
//   type: 'video',
//   url: 'https://interactive-examples.mdn.mozilla.net/media/cc0-videos/flower.mp4',
//   createdAt: new Date('2021-01-01').toISOString(),
//   updatedAt: new Date('2021-01-01'),
//   uploadedBy: '1',
// }, {
//   id: '10123',
//   type: 'audio',
//   url: 'https://www.soundhelix.com/examples/mp3/SoundHelix-Song-1.mp3',
//   createdAt: new Date('2021-01-01').toISOString(),
//   updatedAt: new Date('2021-01-01').toISOString(),
//   uploadedBy: '1',
// }] as MediaSchema[]

export default function PostCard({ post }: { post: PostSchema }) {
  const { t } = useTranslation('translation', { keyPrefix: 'post-card' })

  const content = useMemo(() => `${post.content?.slice(0, 1000)}${(post.content?.length || 0) > 1000 ? '...' : ''}`, [post.content])

  const isTruncated = useMemo(() => (post.content?.length || 0) > 1000, [post.content])

  return post.publishedAt && (
    <TimelineItemCard date={new Date(post.publishedAt)} datePinClassName="mt-7">
      <div className="p-4 space-y-4">
        <div className="w-fit">
          <Link to={post.author ? `/members/${post.author.id}` : '#'}>
            <div className="flex items-center gap-4 hover:text-primary">
              <Avatar className="h-12 w-12 text-foreground">
                <AvatarImage src={post.author?.avatar} />
                <AvatarFallback>
                  {post.author ? `${post.author.firstName.charAt(0)}${post.author.lastName.charAt(0)}` : <p className="text-3xl">?</p>}
                </AvatarFallback>
              </Avatar>

              <div className="flex flex-col">
                <p className="text-sm font-medium">
                  {post.author ? `${post.author.firstName} ${post.author.lastName}` : t('deleted-user')}
                </p>

                {post.author?.nickname && (
                  <p className="text-sm text-muted-foreground">
                    {post.author.nickname}
                  </p>
                )}
              </div>
            </div>
          </Link>
        </div>

        {(post.title || post.content) && (
          <div className="text-justify">
            <MarkdownViewer markdown={`${post.title ? `# ${post.title}\n` : ''}${content}`} />
          </div>
        )}

        {isTruncated && (
          <p className="text-sm text-primary">
            <Link to={`/posts/${post.id}`}>
              {t('readMore')}
            </Link>
          </p>
        )}

        {post.medias.length > 0 && (
          <MediaPreview medias={post.medias} className="m-auto" />
        )}

      </div>

      <div className="flex items-center bg-muted/50 rounded-b-md p-1">
        <CounterButton
          count={post.stats.likes}
          icon={ThumbsUp}
          onClick={() => {}}
          color="blue-400"
        />

        <CounterButton count={post.stats.loves} icon={Heart} onClick={() => {}} color="pink-400" />

        <CounterButton count={post.stats.smiles} icon={Smile} onClick={() => {}} color="yellow-300" />

        <CounterButton count={post.stats.frowns} icon={Frown} onClick={() => {}} color="yellow-300" />

        <CounterButton count={post.stats.comments} icon={MessageSquare} onClick={() => {}} color="primary" />
      </div>
    </TimelineItemCard>
  )
}
