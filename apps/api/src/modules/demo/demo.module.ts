import { MikroOrmModule } from '@mikro-orm/nestjs'
import { Module } from '@nestjs/common'
import { DemoController } from './demo.controller'
import { DemoService } from './demo.service'

@Module({
  imports: [MikroOrmModule.forFeature([])],
  controllers: [DemoController],
  providers: [DemoService],
})
export class DemoModule {}
