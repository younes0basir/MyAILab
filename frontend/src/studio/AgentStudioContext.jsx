import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react'
import { fetchAgentInventory } from '../lib/agentService.js'
import { ApiError } from '../lib/api.js'

/**
 * Shared Agent Studio state.
 *
 * Holds only grounded data: the agent inventory from GET /api/ai/agents, the
 * selected agent id, the selected view, and loading/error/disconnected
 * state. No live status is simulated — the backend reports
 * `execution.liveStatus: false`, so `liveStatus` stays false and the UI shows a
 * disconnected state.
 */

const AgentStudioContext = createContext(null)

/** @typedef {'world' | 'canvas'} StudioView */

export function AgentStudioProvider({ children }) {
  const [agents, setAgents] = useState([])
  const [services, setServices] = useState([])
  const [execution, setExecution] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [loadedAt, setLoadedAt] = useState(null)
  const [selectedAgentId, setSelectedAgentId] = useState(null)
  const [view, setView] = useState('world')
  const [query, setQuery] = useState('')

  const inFlight = useRef(null)

  const load = useCallback(async () => {
    const controller = new AbortController()
    inFlight.current?.abort()
    inFlight.current = controller
    setLoading(true)
    setError('')
    try {
      const data = await fetchAgentInventory()
      if (controller.signal.aborted) return
      setAgents(Array.isArray(data.agents) ? data.agents : [])
      setServices(Array.isArray(data.services) ? data.services : [])
      setExecution(data.execution ?? null)
      setLoadedAt(Date.now())
    } catch (err) {
      if (controller.signal.aborted) return
      const message =
        err instanceof ApiError
          ? err.message
          : err instanceof Error
            ? err.message
            : 'Could not load agent inventory.'
      setError(message)
      setAgents([])
      setServices([])
      setExecution(null)
    } finally {
      if (!controller.signal.aborted) setLoading(false)
    }
  }, [])

  useEffect(() => {
    load()
    return () => {
      inFlight.current?.abort()
    }
  }, [load])

  const selectAgent = useCallback((id) => {
    setSelectedAgentId(id)
  }, [])

  const selectedAgent = useMemo(
    () => agents.find((agent) => agent.id === selectedAgentId) ?? null,
    [agents, selectedAgentId],
  )

  const filteredAgents = useMemo(() => {
    const needle = query.trim().toLowerCase()
    if (!needle) return agents
    return agents.filter((agent) => {
      const haystack = [agent.name, agent.type, agent.description, agent.provider ?? '', agent.model ?? '']
        .join(' ')
        .toLowerCase()
      return haystack.includes(needle)
    })
  }, [agents, query])

  const value = useMemo(
    () => ({
      agents,
      services,
      execution,
      loading,
      error,
      loadedAt,
      liveStatus: false,
      selectedAgentId,
      selectedAgent,
      view,
      query,
      filteredAgents,
      setView,
      setQuery,
      selectAgent,
      reload: load,
    }),
    [
      agents,
      services,
      execution,
      loading,
      error,
      loadedAt,
      selectedAgentId,
      selectedAgent,
      view,
      query,
      filteredAgents,
      selectAgent,
      load,
    ],
  )

  return <AgentStudioContext.Provider value={value}>{children}</AgentStudioContext.Provider>
}

export function useAgentStudio() {
  const value = useContext(AgentStudioContext)
  if (!value) throw new Error('useAgentStudio must be used within AgentStudioProvider')
  return value
}
