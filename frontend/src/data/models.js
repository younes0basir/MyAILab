export const MODELS = [
  {
    id: 'gpt',
    name: 'GPT',
    provider: 'OpenAI',
    mark: 'G',
    blurb: 'Conversations, image direction, and tight video prompts.',
  },
  {
    id: 'claude',
    name: 'Claude',
    provider: 'Anthropic',
    mark: 'C',
    blurb: 'Careful creative direction, from a chat to a shot list.',
  },
  {
    id: 'gemini',
    name: 'Gemini',
    provider: 'Google',
    mark: 'M',
    blurb: 'Ideas that move between conversation, stills, and motion.',
  },
  {
    id: 'local',
    name: 'Local LLM',
    provider: 'On-device',
    mark: 'L',
    blurb: 'Private chat, image, and video drafts that stay in the browser.',
  },
]

export function findModel(modelId) {
  return MODELS.find((model) => model.id === modelId) ?? MODELS[0]
}
