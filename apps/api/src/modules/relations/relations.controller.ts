import { TypedBody, TypedParam, TypedRoute } from '@lonestone/nzoth/server'
import { Controller } from '@nestjs/common'
import { z } from 'zod'
import { CreateRelationDto, createRelationSchema, relationSchema } from './contracts/relations.contract'
import { RelationsService } from './relations.service'

@Controller('relations')
export class RelationsController {
  constructor(private readonly relationsService: RelationsService) {}

  @TypedRoute.Post('', relationSchema)
  create(@TypedBody(createRelationSchema) createRelationDto: CreateRelationDto) {
    return this.relationsService.create(createRelationDto)
  }

  @TypedRoute.Delete(':id')
  remove(@TypedParam('id', z.uuid()) id: string) {
    return this.relationsService.remove(id)
  }
}
