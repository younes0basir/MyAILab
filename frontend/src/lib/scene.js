function hashText(value, salt = 1) {
  let hash = salt >>> 0
  const text = value || 'studio'
  for (let index = 0; index < text.length; index += 1) {
    hash = (Math.imul(hash, 33) + text.charCodeAt(index)) >>> 0
  }
  return hash || 1
}

function unit(hash, shift) {
  return ((hash >>> shift) % 1000) / 1000
}

export function buildScene(prompt, seed = 1) {
  const hash = hashText(prompt, seed + 3)
  const hue = hash % 360
  const hue2 = (hue + 28 + (hash % 70)) % 360
  const hue3 = (hue + 160) % 360
  const id = `scene-${hash.toString(36)}`

  const blobs = [0, 1, 2, 3].map((index) => {
    const shift = index * 5
    return {
      cx: 20 + unit(hash, shift) * 120,
      cy: 18 + unit(hash, shift + 2) * 124,
      r: 22 + unit(hash, shift + 4) * 48,
      hue: index % 2 === 0 ? hue2 : hue3,
      opacity: 0.35 + unit(hash, shift + 1) * 0.4,
    }
  })

  return { id, hue, hue2, blobs }
}

export function aspectFor(text, kind) {
  if (/9:16|portrait|vertical|story|reel/i.test(text)) return '9:16'
  if (/16:9|landscape|wide|cinematic|film/i.test(text)) return '16:9'
  if (kind === 'video') return '16:9'
  return '1:1'
}

export function durationFor(text) {
  const match = String(text).match(/(\d+)\s*(?:s|sec|second|seconde)/i)
  if (!match) return 8
  return Math.min(20, Math.max(4, Number(match[1])))
}
