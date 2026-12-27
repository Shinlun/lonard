import { TypedQuery, TypedRoute } from '@lonestone/nzoth/server'
import { Controller } from '@nestjs/common'
import { Admin } from '../auth/auth.decorator'
import { DemoLanguage, demoLanguageSchema, RestoreDemoResponseDto, restoreDemoResponseSchema } from './contracts/demo.contract'
import { DemoService } from './demo.service'

@Controller('admin/demo')
export class DemoController {
  constructor(private readonly demoService: DemoService) {}

  @TypedRoute.Post('restore', restoreDemoResponseSchema)
  @Admin()
  async restore(
    @TypedQuery('language', demoLanguageSchema.default('fr')) language: DemoLanguage,
  ): Promise<RestoreDemoResponseDto> {
    return this.demoService.restore(language)
  }
}
