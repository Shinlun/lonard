import type { ControllerRenderProps } from 'react-hook-form'
import { Avatar, AvatarFallback, AvatarImage } from '@lonestone/ui/components/primitives/avatar'
import { Button } from '@lonestone/ui/components/primitives/button'
import { Input } from '@lonestone/ui/components/primitives/input'
import { useMemo } from 'react'
import { Controller, useForm } from 'react-hook-form'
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

  const { control, handleSubmit } = useForm<{ file: File }>()

  const { mutate: uploadFile, isPending: isUploadingFile } = useUploadFile({ purpose: 'avatar', entityId: id })

  const onAvatarUpload = (data: { file: File }) => {
    uploadFile(data.file)
  }

  return (
    <>
      {isLoadingMember && <MemberPageSkeleton />}
      {isErrorMember && <div className="italic grid place-items-center h-full">{t('error')}</div>}
      {!isLoadingMember && member && (
        <div className="flex gap-4 border-b border-foreground">
          <div className="flex flex-col gap-4">
            <Avatar className="h-34 w-34 text-4xl outline-2 outline-foreground">
              <AvatarImage src={member.avatar} />
              <AvatarFallback>
                {member.firstName.charAt(0)}
                {member.lastName.charAt(0)}
              </AvatarFallback>
            </Avatar>
            {isMe && (
              <form onSubmit={handleSubmit(onAvatarUpload)}>
                <Controller
                  control={control}
                  name="file"
                  render={({ field }: { field: ControllerRenderProps<{ file: File }> }) => (
                    <Input
                      type="file"
                      accept="image/*"
                      onChange={e => field.onChange(e.target.files?.[0])}
                      onBlur={field.onBlur}
                      name={field.name}
                      ref={field.ref}
                    />
                  )}
                />
                <Button type="submit" disabled={isUploadingFile}>Upload</Button>
              </form>
            )}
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
