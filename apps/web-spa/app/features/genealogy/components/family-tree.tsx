import type { ReactNode } from 'react'
import type { Connector, ExtNode, Node } from 'relatives-tree/lib/types'
import { useMemo } from 'react'
import calcTree from 'relatives-tree'

const HALF_SIZE = 1
const CONNECTOR_COLOR = '#999'

interface FamilyTreeProps {
  nodes: readonly Node[]
  rootId: string
  width: number
  height: number
  renderNode: (node: ExtNode) => ReactNode
}

/**
 * Custom replacement for `react-family-tree` that reuses the same layout engine
 * (`relatives-tree`) but renders the connector between divorced couples as a
 * dashed line instead of a solid one.
 */
export default function FamilyTree({ nodes, rootId, width, height, renderNode }: FamilyTreeProps) {
  const data = useMemo(() => calcTree(nodes, { rootId }), [nodes, rootId])

  const halfWidth = width / 2
  const halfHeight = height / 2

  const divorcedConnectorKeys = useMemo(
    () => getDivorcedConnectorKeys(nodes, data.nodes),
    [nodes, data.nodes],
  )

  return (
    <div
      style={{
        position: 'relative',
        width: data.canvas.width * halfWidth,
        height: data.canvas.height * halfHeight,
      }}
    >
      {data.connectors.map((connector, idx) => (
        <ConnectorLine
          key={idx}
          connector={connector}
          width={halfWidth}
          height={halfHeight}
          dashed={divorcedConnectorKeys.has(toConnectorKey(connector))}
        />
      ))}
      {data.nodes.map(renderNode)}
    </div>
  )
}

interface ConnectorLineProps {
  connector: Connector
  width: number
  height: number
  dashed: boolean
}

function ConnectorLine({ connector, width, height, dashed }: ConnectorLineProps) {
  const [x1, y1, x2, y2] = connector

  return (
    <i
      style={{
        position: 'absolute',
        width: Math.max(1, (x2 - x1) * width + 1),
        height: Math.max(1, (y2 - y1) * height + 1),
        transform: `translate(${x1 * width}px, ${y1 * height}px)`,
        pointerEvents: 'none',
        ...(dashed
          ? { borderTop: `2px dashed ${CONNECTOR_COLOR}` }
          : { background: CONNECTOR_COLOR }),
      }}
    />
  )
}

function toConnectorKey([x1, y1, x2, y2]: Connector): string {
  return `${x1},${y1},${x2},${y2}`
}

function getDivorcedConnectorKeys(nodes: readonly Node[], extNodes: readonly ExtNode[]): Set<string> {
  const extNodeById = new Map(extNodes.map(node => [node.id, node]))
  const keys = new Set<string>()

  for (const node of nodes) {
    for (const spouse of node.spouses) {
      if ((spouse.type as string) !== 'divorced') {
        continue
      }

      const current = extNodeById.get(node.id)
      const partner = extNodeById.get(spouse.id)

      if (!current || !partner) {
        continue
      }

      const x1 = Math.min(current.left, partner.left) + HALF_SIZE
      const x2 = Math.max(current.left, partner.left) + HALF_SIZE
      const y = current.top + HALF_SIZE

      keys.add(`${x1},${y},${x2},${y}`)
    }
  }

  return keys
}
