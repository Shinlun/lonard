import { Controller, Get, HttpCode } from '@nestjs/common'

@Controller()
export class AppController {
  constructor() {}
  @Get()
  getHello(): string {
    return 'Hello World'
  }

  @Get('error')
  @HttpCode(500)
  getError(): string {
    throw new Error('Test error')
  }
}
