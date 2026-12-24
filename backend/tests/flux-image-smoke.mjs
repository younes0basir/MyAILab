import { createServer } from 'node:http'
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import dotenv from 'dotenv'

const directory = dirname(fileURLToPath(import.meta.url))
const html = readFileSync(join(directory, 'flux-image-smoke.html'))
const env = dotenv.parse(readFileSync(join(directory, '..', '.env.local')))
const apiKey = env.NVIDIA_API_KEY || env.Nvidia_API_KEY
if (!apiKey) throw new Error('Set NVIDIA_API_KEY or Nvidia_API_KEY in backend/.env.local')

const server = createServer(async (req, res) => {
  if (req.method === 'GET' && req.url === '/') {
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' })
    res.end(html)
    return
  }
  if (req.method !== 'POST' || req.url !== '/invoke') {
    res.writeHead(404)
    res.end()
    return
  }

  try {
    let body = ''
    for await (const chunk of req) {
      body += chunk
      if (body.length > 10000) throw new Error('Request is too large')
    }
    const prompt = JSON.parse(body).prompt?.trim()
    if (!prompt || prompt.length > 2000) throw new Error('Prompt must be 1–2000 characters')

    const upstream = await fetch('https://ai.api.nvidia.com/v1/genai/black-forest-labs/flux-3-image-klein', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        Accept: 'application/json',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        prompt,
        image: ['data:image/png;example_id,0'],
        width: 1024,
        height: 1024,
        steps: 50,
      }),
      signal: AbortSignal.timeout(120000),
    })
    const data = await upstream.json()
    const artifact = data.artifacts?.[0]
    const payload = {
      upstreamStatus: upstream.status,
      finishReason: artifact?.finishReason ?? null,
      imageBytes: artifact?.base64 ? Buffer.from(artifact.base64, 'base64').length : 0,
      detail: data.detail ?? null,
      imageDataUrl: artifact?.base64 ? `data:image/jpeg;base64,${artifact.base64}` : null,
    }
    res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' })
    res.end(JSON.stringify(payload))
  } catch (error) {
    res.writeHead(500, { 'Content-Type': 'application/json; charset=utf-8' })
    res.end(JSON.stringify({ error: error instanceof Error ? error.message : 'Test failed' }))
  }
  if (process.argv.includes('--once')) server.close()
})

const port = Number(process.env.FLUX_SMOKE_PORT) || 3099
server.listen(port, '127.0.0.1', () => {
  console.log(`Open http://127.0.0.1:${port}/`)
})
