import { Module } from '@nestjs/common'
import { EventsModule } from '../events/events.module'
import { RelationsController } from './relations.controller'
import { RelationsService } from './relations.service'

@Module({
  imports: [EventsModule],
  controllers: [RelationsController],
  providers: [RelationsService],
  exports: [RelationsService],
})
export class RelationsModule {}
