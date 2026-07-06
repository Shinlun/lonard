import type { GenealogyTreeItemSchema } from '@lonestone/openapi-generator'
import type { Gender, Node, RelType } from 'relatives-tree/lib/types'
import { MemberGenderSchema } from '@lonestone/openapi-generator'

export function mapGenealogyTreeToNodes(tree: GenealogyTreeItemSchema[]): Node[] {
  const itemsIds = tree.map(item => item.id)
  const birthDateById = new Map(
    tree.map(item => [item.id, item.member.birthDate ? new Date(item.member.birthDate).getTime() : 0]),
  )

  return tree.map(item => mapGenealogyTreeItemToNode(item, itemsIds, birthDateById))
}

function mapGenealogyTreeItemToNode(item: GenealogyTreeItemSchema, itemsIds: string[], birthDateById: Map<string, number>): Node {
  const byBirthDate = (id1: string, id2: string): number => (birthDateById.get(id1) ?? 0) - (birthDateById.get(id2) ?? 0)

  return {
    id: item.id,
    gender: (item.member.gender === MemberGenderSchema.MALE ? 'male' : 'female') as Gender,
    spouses: [
      ...item.partners.filter(pid => itemsIds.includes(pid)).sort(byBirthDate).map(pid => ({
        id: pid,
        type: 'married' as RelType,
      })),
      ...item.pastPartners.filter(pid => itemsIds.includes(pid)).sort(byBirthDate).map(pid => ({
        id: pid,
        type: 'divorced' as RelType,
      })),
    ],
    siblings: item.siblings.filter(sid => itemsIds.includes(sid)).sort(byBirthDate).map(sid => ({
      id: sid,
      type: 'blood' as RelType,
    })),
    parents: item.parents.filter(pid => itemsIds.includes(pid)).sort(byBirthDate).map(pid => ({
      id: pid,
      type: 'blood' as RelType,
    })),
    children: item.children.filter(cid => itemsIds.includes(cid)).sort(byBirthDate).map(cid => ({
      id: cid,
      type: 'blood' as RelType,
    })),
  }
}
