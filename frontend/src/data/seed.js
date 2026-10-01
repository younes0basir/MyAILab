import { composeReply } from '../lib/chatService.js'
import { findModel } from './models.js'

const HOUR = 60 * 60 * 1000
const DAY = 24 * HOUR

function pair({ id, title, prompt, mode, modelId, updatedAt, pinned = false, feedback = null }) {
  const model = findModel(modelId)
  const user = {
    id: `${id}-user`,
    role: 'user',
    content: prompt,
    mode,
    attachments: [],
    createdAt: updatedAt - HOUR,
  }
  const result = composeReply({ model, messages: [user], variant: 0, mode })
  return {
    id,
    title,
    pinned,
    createdAt: updatedAt - HOUR,
    updatedAt,
    messages: [
      user,
      {
        id: `${id}-assistant`,
        role: 'assistant',
        content: result.content,
        media: result.media,
        task: result.media?.kind || 'chat',
        createdAt: updatedAt,
        status: 'complete',
        feedback,
        modelId,
      },
    ],
  }
}

export function createSeedConversations(now = Date.now()) {
  return [
    pair({
      id: 'seed-portrait',
      title: 'Neon alley portrait',
      prompt: 'A cinematic portrait in a rainy neon alley',
      mode: 'image',
      modelId: 'gemini',
      updatedAt: now - 2 * HOUR,
      pinned: true,
      feedback: 'like',
    }),
    pair({
      id: 'seed-pour',
      title: 'Slow coffee pour',
      prompt: 'An 8 second clip of coffee pouring into a ceramic cup',
      mode: 'video',
      modelId: 'gpt',
      updatedAt: now - 5 * HOUR,
    }),
    pair({
      id: 'seed-opening',
      title: 'Opening shot notes',
      prompt: 'Help me shape the opening of a short travel film',
      mode: 'chat',
      modelId: 'claude',
      updatedAt: now - DAY - 3 * HOUR,
    }),
    pair({
      id: 'seed-still',
      title: 'Bottle still life',
      prompt: 'A square still life of a glass bottle on linen, soft daylight',
      mode: 'image',
      modelId: 'claude',
      updatedAt: now - 4 * DAY,
    }),
    pair({
      id: 'seed-sting',
      title: 'Logo sting',
      prompt: 'A 6 second logo animation on a dark background',
      mode: 'video',
      modelId: 'local',
      updatedAt: now - 18 * DAY,
    }),
  ]
}
