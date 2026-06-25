import type { GenealogyTreeItemSchema } from '@lonestone/openapi-generator'
import type { Gender, Node, RelType } from 'relatives-tree/lib/types'
import { MemberGenderSchema } from '@lonestone/openapi-generator'

export function mapGenealogyTreeToNodes(tree: GenealogyTreeItemSchema[]): Node[] {
  const itemsIds = tree.map(item => item.id)

  return tree.map(item => mapGenealogyTreeItemToNode(item, itemsIds))
}

function mapGenealogyTreeItemToNode(item: GenealogyTreeItemSchema, itemsIds: string[]): Node {
  return {
    id: item.id,
    gender: (item.member.gender === MemberGenderSchema.MALE ? 'male' : 'female') as Gender,
    spouses: [
      ...item.partners.filter(pid => itemsIds.includes(pid)).map(pid => ({
        id: pid,
        type: 'married' as RelType,
      })),
      ...item.pastPartners.filter(pid => itemsIds.includes(pid)).map(pid => ({
        id: pid,
        type: 'divorced' as RelType,
      })),
    ],
    siblings: item.siblings.filter(sid => itemsIds.includes(sid)).map(sid => ({
      id: sid,
      type: 'blood' as RelType,
    })),
    parents: item.parents.filter(pid => itemsIds.includes(pid)).map(pid => ({
      id: pid,
      type: 'blood' as RelType,
    })),
    children: item.children.filter(cid => itemsIds.includes(cid)).map(cid => ({
      id: cid,
      type: 'blood' as RelType,
    })),
  }
}
