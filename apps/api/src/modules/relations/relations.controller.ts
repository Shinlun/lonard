import { TypedBody, TypedParam, TypedRoute } from '@lonestone/nzoth/server'
import { BadRequestException, Controller } from '@nestjs/common'
import { ApiParam } from '@nestjs/swagger'
import { z } from 'zod'
import { Manager } from '../auth/auth.decorator'
import { CreateRelationDto, createRelationSchema, relationSchema } from './contracts/relations.contract'
import { RelationsService } from './relations.service'

@Controller('members/:memberId/relations')
export class RelationsController {
  constructor(private readonly relationsService: RelationsService) {}

  @TypedRoute.Post('', relationSchema)
  @Manager({ source: 'params', key: 'memberId' })
  async create(
    @TypedParam('memberId', z.uuid()) memberId: string,
    @TypedBody(createRelationSchema) createRelationDto: CreateRelationDto,
  ) {
    if (createRelationDto.member1Id !== memberId && createRelationDto.member2Id !== memberId) {
      throw new BadRequestException('Member ID does not match the relation')
    }

    const relation = await this.relationsService.create(createRelationDto)

    const relationDto = await this.relationsService.getById(relation.id)

    return relationDto
  }

  @TypedRoute.Delete(':id')
  @Manager({ source: 'params', key: 'memberId' })
  @ApiParam({ name: 'memberId', type: String, format: 'uuid' })
  remove(
    @TypedParam('id', z.uuid()) id: string,
  ) {
    return this.relationsService.remove(id)
  }
}
