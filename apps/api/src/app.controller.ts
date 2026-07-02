import { Controller, Get, HttpCode } from '@nestjs/common'
import { Public } from './modules/auth/auth.decorator'

@Controller()
export class AppController {
  constructor() {}
  @Get()
  @Public()
  getHello(): string {
    return 'Hello World'
  }

  @Get('error')
  @HttpCode(500)
  @Public()
  getError(): string {
    throw new Error('Test error')
  }
}
