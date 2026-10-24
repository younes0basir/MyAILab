/** @typedef {'completed' | 'failed' | 'partial'} AgentRunStatus */

/** @typedef {object} AgentResult
 * @property {string} agent
 * @property {AgentRunStatus} status
 * @property {string} [summary]
 * @property {unknown} [output]
 * @property {string} [error]
 */

/** @typedef {object} ToolInvocationContext
 * @property {string} userId
 * @property {Record<string, unknown>} body
 * @property {AbortSignal} [signal]
 */

module.exports = {};
