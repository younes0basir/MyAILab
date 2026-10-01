export function balanceMarkdown(source) {
  if (!source) return ''
  const fences = source.match(/```/g)?.length ?? 0
  return fences % 2 === 1 ? `${source}\n\`\`\`` : source
}
