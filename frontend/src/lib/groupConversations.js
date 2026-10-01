const DAY = 24 * 60 * 60 * 1000

export function groupConversations(conversations, now = Date.now()) {
  const start = new Date(now)
  start.setHours(0, 0, 0, 0)
  const today = start.getTime()
  const yesterday = today - DAY
  const week = today - 7 * DAY

  const pinned = []
  const groups = [
    { id: 'today', label: 'Today', items: [] },
    { id: 'yesterday', label: 'Yesterday', items: [] },
    { id: 'week', label: 'Previous 7 days', items: [] },
    { id: 'older', label: 'Older', items: [] },
  ]

  const sorted = conversations.toSorted((a, b) => b.updatedAt - a.updatedAt)

  for (const conversation of sorted) {
    if (conversation.pinned) {
      pinned.push(conversation)
      continue
    }
    const time = conversation.updatedAt
    if (time >= today) groups[0].items.push(conversation)
    else if (time >= yesterday) groups[1].items.push(conversation)
    else if (time >= week) groups[2].items.push(conversation)
    else groups[3].items.push(conversation)
  }

  return {
    pinned,
    groups: groups.filter((group) => group.items.length > 0),
  }
}
