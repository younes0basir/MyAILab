/** @type {Array<{ id: string, modelKey: string, name: string, provider: string, mark: string, blurb: string }>} */
export const MODELS = [
  {
    id: 'chat-default',
    modelKey: '',
    name: 'NVIDIA Chat',
    provider: 'NVIDIA NIM',
    mark: 'N',
    blurb: 'Loading chat models…',
  },
]

/**
 * @param {Array<{ id: string, modelKey: string, displayName: string, description?: string, provider?: { name?: string } }>} apiModels
 */
export function setChatModels(apiModels) {
  if (!Array.isArray(apiModels) || apiModels.length === 0) return
  MODELS.length = 0
  for (const row of apiModels) {
    const name = row.displayName || row.modelKey || 'Chat'
    MODELS.push({
      id: row.id,
      modelKey: row.modelKey,
      name,
      provider: row.provider?.name ?? 'NVIDIA NIM',
      mark: name.charAt(0).toUpperCase() || 'N',
      blurb: row.description || 'Conversation via NVIDIA integrate.',
    })
  }
}

export function findModel(modelId) {
  return MODELS.find((model) => model.id === modelId) ?? MODELS[0]
}

export function findModelByKey(modelKey) {
  return MODELS.find((model) => model.modelKey === modelKey) ?? MODELS[0]
}
