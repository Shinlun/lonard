import { TypedBody, TypedParam, TypedRoute } from '@lonestone/nzoth/server'
import { Controller } from '@nestjs/common'
import { z } from 'zod'
import { Manager, RelationManager } from '../auth/auth.decorator'
import { CreateRelationDto, createRelationSchema, relationSchema, UpdateRelationDto, updateRelationSchema } from './contracts/relations.contract'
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

  @TypedRoute.Patch(':id', relationSchema)
  @RelationManager({ source: 'params', key: 'id' })
  async update(
    @TypedParam('id', z.uuid()) id: string,
    @TypedBody(updateRelationSchema) updateRelationDto: UpdateRelationDto,
  ) {
    await this.relationsService.update(id, updateRelationDto)

    const relationDto = await this.relationsService.getById(id)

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
