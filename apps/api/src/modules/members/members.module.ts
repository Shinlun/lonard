import { Module } from '@nestjs/common'
import { AuthModule } from '../auth/auth.module'
import { MediaModule } from '../media/media.module'
import { RelationsModule } from '../relations/relations.module'
import { MembersController } from './members.controller'
import { MembersService } from './members.service'

@Module({
  imports: [AuthModule, RelationsModule, MediaModule],
  controllers: [MembersController],
  providers: [MembersService],
  exports: [MembersService],
})
export class MembersModule {}
