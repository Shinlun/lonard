import { TypedRoute } from '@lonestone/nzoth/server'
import { BadRequestException, Body, Controller, FileTypeValidator, MaxFileSizeValidator, ParseFilePipe, Session, UploadedFile, UploadedFiles, UseInterceptors } from '@nestjs/common'
import { FileInterceptor, FilesInterceptor } from '@nestjs/platform-express'
import { ApiBody, ApiConsumes } from '@nestjs/swagger'
import { LoggedInBetterAuthSession } from 'src/config/better-auth.config'
import { z } from 'zod'
import { mediaSchema } from './contracts/media.contract'
import { MediaGuard } from './media.guards'
import { MediaService } from './media.service'

const ALLOWED_MIME_TYPES_PREFIXES = ['image', 'video', 'audio']

const ALLOWED_MIME_TYPES_REGEXP = new RegExp(`^(${ALLOWED_MIME_TYPES_PREFIXES.join('|')})/.+`)

@Controller('media')
export class MediaController {
  constructor(
    private readonly mediaService: MediaService,
    private readonly mediaGuard: MediaGuard,
  ) {}

  @TypedRoute.Post('single', mediaSchema)
  @ApiConsumes('multipart/form-data')
  @UseInterceptors(FileInterceptor('file'))
  @ApiBody({
    schema: {
      type: 'object',
      properties: {
        file: { type: 'string', format: 'binary' },
        purpose: { type: 'string', enum: ['avatar', 'post', 'gallery'], default: 'gallery' },
        entityId: { type: 'string', nullable: true },
      },
    },
  })
  async uploadSingleFile(
    @UploadedFile(new ParseFilePipe({
      validators: [
        new MaxFileSizeValidator({ maxSize: 1024 * 1024 * 1024 * 5 }),
        new FileTypeValidator({ fileType: ALLOWED_MIME_TYPES_REGEXP }),
      ],
    })) file: Express.Multer.File,
    @Body('purpose') purpose: 'avatar' | 'post' | 'gallery',
    @Body('entityId') entityId: string,
    @Session() session: LoggedInBetterAuthSession,
  ) {
    if (purpose === 'post' && !entityId) {
      throw new BadRequestException('Entity ID is required')
    }

    // Check if user has the right to change member's avatar
    if (purpose === 'avatar' && entityId && entityId !== session.user.member!.id) {
      await this.mediaGuard.isManager(session.user, entityId)
    }

    const media = await this.mediaService.uploadFile(file, session.user.member!.id, purpose, entityId)

    return this.mediaService.getById(media.id)
  }

  @TypedRoute.Post('multiple', z.array(mediaSchema))
  @ApiConsumes('multipart/form-data')
  @UseInterceptors(FilesInterceptor('files'))
  @ApiBody({
    schema: {
      type: 'object',
      properties: {
        files: { type: 'array', items: { type: 'string', format: 'binary' } },
        purpose: { type: 'string', enum: ['post', 'gallery'], default: 'gallery' },
        postId: { type: 'string', nullable: true },
      },
    },
  })
  async uploadMultipleFiles(
    @UploadedFiles(new ParseFilePipe({
      validators: [
        new MaxFileSizeValidator({ maxSize: 1024 * 1024 * 1024 * 5 }), // 5GB
        new FileTypeValidator({ fileType: ALLOWED_MIME_TYPES_REGEXP }),
      ],
    })) files: Express.Multer.File[],
    @Body('purpose') purpose: 'post' | 'gallery',
    @Body('postId') postId: string,
    @Session() session: LoggedInBetterAuthSession,
  ) {
    if (purpose === 'post' && !postId) {
      throw new BadRequestException('Post ID is required')
    }

    const medias = await Promise.all(files.map(file => this.mediaService.uploadFile(file, session.user.member!.id, purpose, postId)))

    return Promise.all(medias.map(media => this.mediaService.getById(media.id)))
  }
}
