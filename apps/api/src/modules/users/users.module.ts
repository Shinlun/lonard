import { Module } from '@nestjs/common'
import { AuthModule } from '../auth/auth.module'
import { RelationsModule } from '../relations/relations.module'
import { UsersController } from './users.controller'
import { UsersService } from './users.service'

@Module({
  imports: [AuthModule, RelationsModule],
  controllers: [UsersController],
  providers: [UsersService],
  exports: [UsersService],
})
export class UsersModule {}
