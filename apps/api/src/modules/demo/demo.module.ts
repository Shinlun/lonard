import { MikroOrmModule } from '@mikro-orm/nestjs'
import { Module } from '@nestjs/common'
import { MediaModule } from '../media/media.module'
import { DemoController } from './demo.controller'
import { DemoService } from './demo.service'

@Module({
  imports: [MikroOrmModule.forFeature([]), MediaModule],
  controllers: [DemoController],
  providers: [DemoService],
})
export class DemoModule {}
