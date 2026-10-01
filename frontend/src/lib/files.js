const TEXT_FILE = /\.(md|markdown|txt|json|csv|js|jsx|ts|tsx|py|css|html|sql|ya?ml)$/i

export async function readAttachment(entry) {
  const file = entry.file
  const textLike = file.type.startsWith('text/') || TEXT_FILE.test(file.name)
  let excerpt = ''

  if (textLike && file.size <= 200_000) {
    try {
      excerpt = (await file.text()).slice(0, 1200)
    } catch {
      excerpt = ''
    }
  }

  return {
    id: entry.key,
    name: file.name,
    size: file.size,
    type: file.type || 'application/octet-stream',
    excerpt,
    previewUrl: entry.previewUrl || '',
  }
}
