import { TypedBody, TypedParam, TypedQuery, TypedRoute } from '@lonestone/nzoth/server'
import { BadRequestException, Controller } from '@nestjs/common'
import { ApiParam } from '@nestjs/swagger'
import { z } from 'zod'
import { Manager, RelationManager } from '../auth/auth.decorator'
import { CreateRelationDto, createRelationSchema, relationSchema } from './contracts/relations.contract'
import { RelationsService } from './relations.service'

@Controller('relations')
export class RelationsController {
  constructor(private readonly relationsService: RelationsService) {}

  @TypedRoute.Post('', relationSchema)
  @Manager({ source: 'body', key: ['member1Id', 'member2Id'] })
  async create(
    @TypedBody(createRelationSchema) createRelationDto: CreateRelationDto,
  ) {
    const relation = await this.relationsService.create(createRelationDto)

    const relationDto = await this.relationsService.getById(relation.id)

    return relationDto
  }

  @TypedRoute.Delete(':id')
  @RelationManager({ source: 'params', key: 'id' })
  async remove(
    @TypedParam('id', z.uuid()) id: string,
  ) {
    await this.relationsService.remove(id)
  }
}
