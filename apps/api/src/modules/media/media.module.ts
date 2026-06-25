import { Module } from '@nestjs/common'
import { S3Service } from './clients/s3-client.service'
import { STORAGE_CLIENT } from './clients/storage-client.interface'
import { MediaController } from './media.controller'
import { MediaGuard } from './media.guards'
import { MediaService } from './media.service'

@Module({
  providers: [
    MediaService,
    MediaGuard,
    S3Service,
    {
      provide: STORAGE_CLIENT,
      useClass: S3Service,
    },
  ],
  controllers: [MediaController],
  exports: [MediaService],
})
export class MediaModule {}
