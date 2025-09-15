import { FileInput } from '@lonestone/ui/components/layout/inputs/FileInput'
import TruncatedText from '@lonestone/ui/components/layout/TruncatedText'
import { Avatar, AvatarFallback, AvatarImage } from '@lonestone/ui/components/primitives/avatar'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@lonestone/ui/components/primitives/tabs'
import { cn } from '@lonestone/ui/lib/utils'
import { useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import { useParams } from 'react-router'
import { authClient } from '@/lib/auth-client'
import { useUploadFile } from '@/queries/media'
import { useGetMemberById } from '@/queries/members'
import MemberPageSkeleton from './member-page-skeleton'

export default function MemberPage() {
  const { t } = useTranslation('translation', { keyPrefix: 'member-page' })

  const { id } = useParams<{ id: string }>()

  const { data: member, isLoading: isLoadingMember, isError: isErrorMember } = useGetMemberById(id!)

  const { data: sessionData } = authClient.useSession()

  const isMe = useMemo(() => member?.id === sessionData?.user.member.id, [member, sessionData])

  const { mutate: uploadFile, isPending: isUploadingFile } = useUploadFile({ purpose: 'avatar', entityId: id })

  const onAvatarUpload = (file: File) => {
    uploadFile(file)
  }

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    e.preventDefault()
    const file = e.target.files?.[0]

    if (file) {
      onAvatarUpload(file)
    }
  }

  return (
    <>
      {isLoadingMember && <MemberPageSkeleton />}
      {isErrorMember && <div className="italic grid place-items-center h-full">{t('error')}</div>}
      {!isLoadingMember && member && (
        <div className="flex gap-4">
          <div className="flex flex-col gap-4">
            <div className="relative w-fit">
              <Avatar className="h-34 w-34 text-4xl outline-2 outline-foreground">
                <AvatarImage src={member.avatar} />
                <AvatarFallback>
                  {member.firstName.charAt(0)}
                  {member.lastName.charAt(0)}
                </AvatarFallback>
              </Avatar>
              {isMe && (
                <FileInput
                  mediaType="image"
                  onChange={handleFileChange}
                  className="bg-background border border-muted-foreground rounded-full absolute bottom-0 right-0"
                  isUploading={isUploadingFile}
                />
              )}
            </div>
            <div className="flex flex-col gap-1">
              <p className="text-lg flex items-center gap-2 w-40 hover:cursor-pointer">
                <TruncatedText text={`${member.firstName} ${member.lastName}`} />
                {isMe && (
                  <span className="text-xs text-muted-foreground">
                    (
                    {t('me')}
                    )
                  </span>
                )}
              </p>
              <p className="text-md text-muted-foreground">
                {member.nickname}
              </p>
            </div>
          </div>
          <Tabs
            defaultValue={member.authUser ? 'posts' : 'infos'}
            className={cn(
              'w-full stretch self-end',
              member.maidenName ? 'mb-2' : '-mb-4',
            )}
          >
            <TabsList className="border-b border-muted-foreground w-full rounded-none flex justify-start items-center bg-transparent">
              <TabsTrigger value="infos">{t('infos')}</TabsTrigger>
              {member.authUser
                && (
                  <>
                    <TabsTrigger value="posts">{t('posts')}</TabsTrigger>
                    <TabsTrigger value="media">{t('media')}</TabsTrigger>
                  </>
                )}
            </TabsList>
            <TabsContent value="posts">{t('posts')}</TabsContent>
            <TabsContent value="infos">{t('infos')}</TabsContent>
            <TabsContent value="media">{t('media')}</TabsContent>
          </Tabs>
        </div>
      )}
    </>
  )
}
