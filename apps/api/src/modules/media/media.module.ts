import { Module } from '@nestjs/common'
import { S3Service } from './clients/s3-client.service'
import { STORAGE_CLIENT } from './clients/storage-client.interface'
import { MediaService } from './media.service'

@Module({
  providers: [
    MediaService,
    S3Service,
    {
      provide: STORAGE_CLIENT,
      useClass: S3Service,
    },
  ],
  exports: [MediaService],
})
export class MediaModule {}
