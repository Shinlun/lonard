import { FileInput } from '@lonestone/ui/components/layout/inputs/FileInput'
import { Avatar, AvatarFallback, AvatarImage } from '@lonestone/ui/components/primitives/avatar'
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
        <div className="flex gap-4 border-b border-foreground">
          <div className="flex flex-col gap-4">
            <div className="relative">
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
                  className="bg-background border border-foreground rounded-full absolute bottom-0 right-5"
                  isUploading={isUploadingFile}
                />
              )}
            </div>
            <div className="flex flex-col gap-1">
              <p className="text-lg flex items-center gap-2">
                {member.firstName}
                {' '}
                {member.lastName}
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
        </div>
      )}
    </>
  )
}
