import { apiFetch } from './api.js'

/**
 * Fetch the code-grounded agent inventory from GET /api/ai/agents.
 * The backend reports `status: "unknown"` and `execution.supported: false`
 * because no live status, run history, or event stream is tracked.
 * @returns {Promise<{ agents: any[], services: any[], execution: any }>}
 */
export function fetchAgentInventory() {
  return apiFetch('/api/ai/agents')
}
