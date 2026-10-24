import { Image, MessageSquare, Sparkles, Video } from 'lucide-react'

/** @param {string} providerCode @param {string} lane */
export function providerSlotKey(providerCode, lane) {
  return `${providerCode}:${lane}`.toUpperCase()
}

/** @param {Record<string, boolean>} preferOwnKeys @param {string} preferKey */
export function isPreferOwnKey(preferOwnKeys, preferKey) {
  const id = preferKey.toUpperCase()
  if (id in preferOwnKeys) return preferOwnKeys[id]
  const provider = id.split(':')[0]
  if (provider && provider in preferOwnKeys) return preferOwnKeys[provider]
  return true
}

/** @param {'image' | 'chat' | 'video'} category */
export function categoryMeta(category) {
  switch (category) {
    case 'image':
      return { label: 'Image', icon: Image, order: 0 }
    case 'chat':
      return { label: 'Chat', icon: MessageSquare, order: 1 }
    case 'video':
      return { label: 'Video', icon: Video, order: 2 }
    default:
      return { label: 'Provider', icon: Sparkles, order: 9 }
  }
}

/** @param {string} category */
export function providerAccentClass(category) {
  switch (category) {
    case 'image':
      return 'from-[#76b900]/15 to-transparent border-[#76b900]/25'
    case 'chat':
      return 'from-[color-mix(in_srgb,var(--ink)_8%,transparent)] to-transparent border-line'
    case 'video':
      return 'from-[#6366f1]/12 to-transparent border-[#6366f1]/20'
    default:
      return 'from-transparent to-transparent border-line'
  }
}
