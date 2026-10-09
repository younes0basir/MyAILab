import { useCallback, useEffect, useMemo } from 'react'
import {
  Background,
  Controls,
  Handle,
  MiniMap,
  Position,
  ReactFlow,
  ReactFlowProvider,
  useEdgesState,
  useNodesState,
} from '@xyflow/react'
import '@xyflow/react/dist/style.css'
import { useAgentStudio } from '../../studio/AgentStudioContext.jsx'

const AGENT_NODE_STYLE = {
  borderRadius: '12px',
  border: '1px solid #2e2e2a',
  background: '#ffffff',
  padding: '8px 10px',
  width: 180,
  fontSize: '12px',
}

const SERVICE_NODE_STYLE = {
  borderRadius: '10px',
  border: '1px dashed #8a877c',
  background: '#f3f1eb',
  padding: '6px 10px',
  width: 150,
  fontSize: '11px',
}

const CONFIGURED_NODE_STYLE = {
  borderRadius: '12px',
  border: '1px dashed #8a877c',
  background: '#f3f1eb',
  padding: '8px 10px',
  width: 180,
  fontSize: '12px',
  opacity: 0.85,
}

function NodeHandles() {
  return (
    <>
      <Handle id="in" type="target" position={Position.Top} />
      <Handle id="out" type="source" position={Position.Bottom} />
    </>
  )
}

function AgentNode({ data }) {
  const { selectedAgentId, selectAgent } = useAgentStudio()
  const selected = selectedAgentId === data.id
  return (
    <div
      style={{
        ...AGENT_NODE_STYLE,
        borderColor: selected ? '#1c1b19' : '#2e2e2a',
        boxShadow: selected ? '0 0 0 2px rgba(28,27,25,0.18)' : 'none',
        cursor: 'pointer',
      }}
      onClick={() => selectAgent(data.id)}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault()
          selectAgent(data.id)
        }
      }}
    >
      <NodeHandles />
      <div style={{ fontWeight: 600, color: '#1c1b19' }}>{data.label}</div>
      <div style={{ color: '#6f6d67', marginTop: 2 }}>
        {data.provider ?? 'No provider'} · {data.model ?? 'No model bound'}
      </div>
      <div style={{ color: '#8a877c', marginTop: 2, fontSize: '11px' }}>{data.type}</div>
    </div>
  )
}

function ServiceNode({ data }) {
  return (
    <div style={SERVICE_NODE_STYLE}>
      <NodeHandles />
      <div style={{ fontWeight: 600, color: '#1c1b19' }}>{data.label}</div>
      <div style={{ color: '#6f6d67', marginTop: 2 }}>provider · service</div>
    </div>
  )
}

function ConfiguredNode({ data }) {
  const { selectedAgentId, selectAgent } = useAgentStudio()
  const selected = selectedAgentId === data.id
  return (
    <div
      style={{
        ...CONFIGURED_NODE_STYLE,
        borderColor: selected ? '#1c1b19' : '#8a877c',
        cursor: 'pointer',
      }}
      onClick={() => selectAgent(data.id)}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault()
          selectAgent(data.id)
        }
      }}
    >
      <NodeHandles />
      <div style={{ fontWeight: 600, color: '#6f6d67' }}>{data.label}</div>
      <div style={{ color: '#8a877c', marginTop: 2, fontSize: '11px' }}>
        configured · not invoked
      </div>
      <div style={{ color: '#8a877c', marginTop: 2, fontSize: '11px' }}>
        {data.model ?? 'No model bound'}
      </div>
    </div>
  )
}

const nodeTypes = {
  agent: AgentNode,
  service: ServiceNode,
  configured: ConfiguredNode,
}

function buildGraph(agents, services) {
  const nodes = []
  const edges = []

  // Runtime agents
  const runtimePositions = {
    router: { x: 0, y: 0 },
    chat: { x: -260, y: 160 },
    image: { x: 0, y: 200 },
    video: { x: 260, y: 160 },
  }
  agents
    .filter((a) => a.runtime === 'active')
    .forEach((agent) => {
      const pos = runtimePositions[agent.id] ?? { x: 0, y: 300 }
      nodes.push({
        id: agent.id,
        type: 'agent',
        position: pos,
        data: {
          id: agent.id,
          label: agent.name,
          type: agent.type,
          provider: agent.provider,
          model: agent.model,
        },
      })
    })

  // Configured (not invoked) roles — isolated, no edges
  agents
    .filter((a) => a.runtime === 'configured')
    .forEach((agent, i) => {
      nodes.push({
        id: agent.id,
        type: 'configured',
        position: { x: 520 + (i % 2) * 220, y: 360 + Math.floor(i / 2) * 120 },
        data: { id: agent.id, label: agent.name, model: agent.model },
      })
    })

  // Service nodes
  const servicePositions = {
    'service-nvidia-nim': { x: -120, y: 420 },
    'service-agnes': { x: 220, y: 420 },
    'service-puter': { x: 120, y: 540 },
  }
  services.forEach((service) => {
    nodes.push({
      id: service.id,
      type: 'service',
      position: servicePositions[service.id] ?? { x: 0, y: 500 },
      data: { label: service.name },
    })
  })

  // Edges — only confirmed runtime dispatch / service dependencies, and only
  // when both endpoint nodes actually exist (so xyflow never receives edges
  // pointing at missing nodes, which would cause it to drop them silently).
  const nodeIds = new Set(nodes.map((n) => n.id))
  const candidateEdges = [
    { id: 'router-chat', source: 'router', target: 'chat' },
    { id: 'router-image', source: 'router', target: 'image' },
    { id: 'router-video', source: 'router', target: 'video' },
    { id: 'chat-nvidia', source: 'chat', target: 'service-nvidia-nim' },
    { id: 'image-nvidia', source: 'image', target: 'service-nvidia-nim' },
    { id: 'image-puter', source: 'image', target: 'service-puter' },
    { id: 'video-agnes', source: 'video', target: 'service-agnes' },
  ]
  for (const edge of candidateEdges) {
    if (nodeIds.has(edge.source) && nodeIds.has(edge.target)) {
      edges.push({
        ...edge,
        sourceHandle: 'out',
        targetHandle: 'in',
        type: 'default',
        animated: false,
      })
    }
  }

  return { nodes, edges }
}

function CanvasGraph({ agents, services, selectAgent }) {
  const graph = useMemo(() => buildGraph(agents, services), [agents, services])
  const [nodes, setNodes, onNodesChange] = useNodesState(graph.nodes)
  const [edges, setEdges, onEdgesChange] = useEdgesState(graph.edges)

  useEffect(() => {
    setNodes(graph.nodes)
    setEdges(graph.edges)
  }, [graph, setNodes, setEdges])

  const onNodeClick = useCallback(
    (_event, node) => {
      if (node.type === 'agent' || node.type === 'configured') {
        selectAgent(node.id)
      }
    },
    [selectAgent],
  )

  return (
    <ReactFlow
      nodes={nodes}
      edges={edges}
      onNodesChange={onNodesChange}
      onEdgesChange={onEdgesChange}
      onNodeClick={onNodeClick}
      nodeTypes={nodeTypes}
      fitView
      fitViewOptions={{ padding: 0.2 }}
      minZoom={0.3}
      maxZoom={2}
    >
      <Background color="#e6e4de" gap={20} size={1} />
      <MiniMap
        pannable
        zoomable
        nodeColor={(n) => (n.type === 'service' ? '#f3f1eb' : n.type === 'configured' ? '#ebe8e1' : '#ffffff')}
        nodeStrokeColor="#8a877c"
        maskColor="rgba(247,246,243,0.6)"
      />
      <Controls showInteractive={false} />
    </ReactFlow>
  )
}

function CanvasInner() {
  const { agents, services, loading, error, selectAgent } = useAgentStudio()

  if (loading) {
    return (
      <div className="flex h-full items-center justify-center text-sm text-muted">
        Loading agent graph…
      </div>
    )
  }
  if (error) {
    return (
      <div className="flex h-full items-center justify-center p-6 text-center">
        <div className="max-w-sm rounded-2xl border border-line bg-surface p-5">
          <h3 className="text-sm font-semibold text-danger">Could not load agents</h3>
          <p className="mt-2 text-xs leading-relaxed text-muted">{error}</p>
        </div>
      </div>
    )
  }
  if (agents.length === 0) {
    return (
      <div className="flex h-full items-center justify-center p-6 text-center">
        <div className="max-w-sm rounded-2xl border border-line bg-surface p-5">
          <h3 className="text-sm font-semibold text-ink">No agents</h3>
          <p className="mt-2 text-xs leading-relaxed text-muted">
            The backend returned an empty agent inventory.
          </p>
        </div>
      </div>
    )
  }

  return (
    <div className="h-full w-full bg-canvas">
      <CanvasGraph agents={agents} services={services} selectAgent={selectAgent} />
    </div>
  )
}

export function AgentCanvas() {
  return (
    <ReactFlowProvider>
      <CanvasInner />
    </ReactFlowProvider>
  )
}
