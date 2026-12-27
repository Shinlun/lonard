import type { MemberSchema } from '@lonestone/openapi-generator'
import type { ClientLoaderFunctionArgs, UIMatch } from 'react-router'
import { membersControllerGetById } from '@lonestone/openapi-generator'
import { CarouselOverlay } from '@lonestone/ui/components/layout/CarouselOverlay'
import { FileInput } from '@lonestone/ui/components/layout/inputs/FileInput'
import TruncatedText from '@lonestone/ui/components/layout/TruncatedText'
import { Avatar, AvatarFallback, AvatarImage } from '@lonestone/ui/components/primitives/avatar'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@lonestone/ui/components/primitives/tabs'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useParams } from 'react-router'
import { useTour } from '@/features/onboarding/hooks/use-tour'
import { TOUR_STEPS } from '@/features/onboarding/utils/tours'
import useCanEditMember from '@/hooks/useCanEditMember'
import { useUploadFile } from '@/queries/media'
import { useGetMemberById } from '@/queries/members'
import MemberAbout from '../member-about/member-about'
import MemberPosts from '../member-posts/member-posts'
import MemberPageSkeleton from './member-page-skeleton'

interface MemberPageLoaderData {
  member: MemberSchema | undefined
}

export async function clientLoader({ params }: ClientLoaderFunctionArgs): Promise<MemberPageLoaderData> {
  const { id } = params

  if (!id) {
    return { member: undefined }
  }

  const { data: member } = await membersControllerGetById({ path: { id } })

  return { member }
}

export const handle = {
  breadcrumb: (match: UIMatch<MemberPageLoaderData>) => {
    if (!match.loaderData?.member) {
      return {
        i18nKey: 'profile',
      }
    }

    return {
      label: match.loaderData?.member?.nickname ?? match.loaderData?.member?.firstName,
    }
  },
}

export default function MemberPage() {
  const { t } = useTranslation('translation', { keyPrefix: 'member-page' })

  const { id } = useParams<{ id: string }>()

  const { data: member, isLoading: isLoadingMember, isError: isErrorMember } = useGetMemberById(id!)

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

  const { isMe, isManager } = useCanEditMember(member)

  // Only on the user's own profile, once it is loaded.
  useTour('profile', TOUR_STEPS.profile, { isReady: !isLoadingMember && Boolean(member), isEnabled: isMe })

  const [isCarouselOpen, setIsCarouselOpen] = useState(false)

  return (
    <>
      {isLoadingMember && <MemberPageSkeleton />}
      {isErrorMember && <div className="italic grid place-items-center h-full">{t('error')}</div>}
      {!isLoadingMember && member && (
        <div className="flex gap-12 flex-col lg:flex-row">
          <div className="flex flex-col gap-4 items-center lg:items-start">
            <div className="relative w-fit" data-tour="profile-photo">
              <Avatar className="h-34 w-34 text-4xl outline-2 outline-foreground">
                <AvatarImage src={member.avatar} onClick={() => setIsCarouselOpen(true)} />
                <AvatarFallback>
                  {member.firstName.charAt(0)}
                  {member.lastName.charAt(0)}
                </AvatarFallback>
              </Avatar>
              {isManager && (
                <FileInput
                  mediaTypes={['image']}
                  onChange={handleFileChange}
                  className="bg-background border border-muted-foreground rounded-full absolute bottom-0 right-0"
                  isUploading={isUploadingFile}
                />
              )}
            </div>
            <div className="flex flex-col gap-1">
              <p className="text-lg flex items-center gap-2 lg:w-40 hover:cursor-pointer">
                <TruncatedText text={`${member.firstName} ${member.lastName}`} />
                {isMe && (
                  <span className="text-xs text-muted-foreground">
                    (
                    {t('me')}
                    )
                  </span>
                )}
              </p>
              <p className="text-md text-muted-foreground text-center lg:text-left">
                {member.nickname}
              </p>
            </div>
          </div>
          <Tabs
            defaultValue="about"
            className="w-full stretch self-start"
          >
            <TabsList className="w-full rounded-none flex justify-start items-center bg-transparent">
              <TabsTrigger value="about">{t('about')}</TabsTrigger>
              {member.authUser
                && (
                  <TabsTrigger value="posts">{t('posts')}</TabsTrigger>
                )}
            </TabsList>
            <TabsContent value="posts" className="stretch mt-4">
              <MemberPosts key={member.id} member={member} />
            </TabsContent>
            <TabsContent value="about" className="stretch mt-4">
              <MemberAbout member={member} />
            </TabsContent>
          </Tabs>
        </div>
      )}

      {isCarouselOpen && (
        <CarouselOverlay
          medias={[{
            id: member?.avatar ?? '',
            type: 'image',
            url: member?.avatar ?? '',
            uploadedBy: member?.authUser?.id ?? '',
            createdAt: member?.authUser?.createdAt ?? '',
            updatedAt: member?.authUser?.updatedAt ?? '',
          }]}
          onClose={() => setIsCarouselOpen(false)}
          displayedMediaId={member?.avatar ?? ''}
        />
      )}
    </>
  )
}
