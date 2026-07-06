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

  const { skipKeys, dashedSegments } = useMemo(
    () => getDivorcedConnectors(nodes, data.nodes),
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
      {data.connectors.map((connector, idx) =>
        skipKeys.has(toConnectorKey(connector))
          ? null
          : (
              <ConnectorLine
                key={idx}
                connector={connector}
                width={halfWidth}
                height={halfHeight}
                dashed={false}
              />
            ),
      )}
      {dashedSegments.map(segment => (
        <ConnectorLine
          key={`divorced-${toConnectorKey(segment)}`}
          connector={segment}
          width={halfWidth}
          height={halfHeight}
          dashed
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

/**
 * Replicates `relatives-tree`'s `getSpouse`: the primary partner is the first
 * `married` spouse, otherwise the spouse with the most children. Used to figure
 * out how a divorced couple is laid out (see `getDivorcedConnectorKeys`).
 */
function getPrimaryPartnerId(node: Node, childCountById: Map<string, number>): string | undefined {
  const married = node.spouses.find(spouse => (spouse.type as string) === 'married')
  if (married) {
    return married.id
  }
  if (node.spouses.length > 0) {
    return [...node.spouses].sort((a, b) => (childCountById.get(b.id) ?? 0) - (childCountById.get(a.id) ?? 0))[0].id
  }

  return undefined
}

function addHorizontalKey(keys: Set<string>, xa: number, xb: number, y: number): void {
  if (xa === xb) {
    return
  }
  keys.add(`${Math.min(xa, xb)},${y},${Math.max(xa, xb)},${y}`)
}

interface DivorcedConnectors {
  /** Keys of the connectors `relatives-tree` drew for divorced links, to skip. */
  skipKeys: Set<string>
  /** Our own dashed links, drawn strictly between the two partners' centers. */
  dashedSegments: Connector[]
}

/**
 * Determines the divorced-couple links.
 *
 * `relatives-tree` draws a divorced link either center-to-center (standalone
 * couple) or from the side node's center to the LEFT EDGE of the anchor's couple
 * unit (when the anchor also has a current/married spouse and the pair is nested).
 * The latter overlaps the anchor's solid married connector, so instead of
 * restyling the library connector we skip it entirely (`skipKeys` covers both
 * shapes) and draw our own dashed line strictly between the two partners' centers.
 */
function getDivorcedConnectors(nodes: readonly Node[], extNodes: readonly ExtNode[]): DivorcedConnectors {
  const extNodeById = new Map(extNodes.map(node => [node.id, node]))
  const nodeById = new Map(nodes.map(node => [node.id, node]))
  const childCountById = new Map(nodes.map(node => [node.id, node.children.length]))
  const skipKeys = new Set<string>()
  const segmentByKey = new Map<string, Connector>()

  const unitLeftEdge = (node: ExtNode): number => {
    const source = nodeById.get(node.id)
    const primaryId = source ? getPrimaryPartnerId(source, childCountById) : undefined
    const primary = primaryId ? extNodeById.get(primaryId) : undefined
    return primary ? Math.min(node.left, primary.left) : node.left
  }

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

      const y = current.top + HALF_SIZE
      const centerA = current.left + HALF_SIZE
      const centerB = partner.left + HALF_SIZE

      addHorizontalKey(skipKeys, centerA, centerB, y)
      addHorizontalKey(skipKeys, centerB, unitLeftEdge(current) + HALF_SIZE, y)
      addHorizontalKey(skipKeys, centerA, unitLeftEdge(partner) + HALF_SIZE, y)

      const x1 = Math.min(centerA, centerB)
      const x2 = Math.max(centerA, centerB)
      segmentByKey.set(`${x1},${y},${x2},${y}`, [x1, y, x2, y])
    }
  }

  return { skipKeys, dashedSegments: [...segmentByKey.values()] }
}
