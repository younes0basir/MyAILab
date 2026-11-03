import { useEffect, useId, useState } from 'react'
import { Download, Pause, Pencil, Play } from 'lucide-react'
import { buildScene } from '../lib/scene.js'

const FRAME = {
  '1:1': 'aspect-square w-full max-w-[420px]',
  '16:9': 'aspect-video w-full',
  '9:16': 'aspect-[9/16] w-full max-w-[280px]',
  '21:9': 'aspect-[21/9] w-full',
  '4:3': 'aspect-[4/3] w-full',
  '3:4': 'aspect-[3/4] w-full max-w-[360px]',
}

function Scene({ prompt, seed }) {
  const reactId = useId().replace(/:/g, '')
  const scene = buildScene(prompt, seed)
  const gradientId = `${scene.id}-${reactId}`

  return (
    <svg viewBox="0 0 160 160" className="h-full w-full" role="img" aria-label={prompt}>
      <defs>
        <linearGradient id={gradientId} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor={`hsl(${scene.hue} 42% 42%)`} />
          <stop offset="1" stopColor={`hsl(${scene.hue2} 38% 18%)`} />
        </linearGradient>
      </defs>
      <rect width="160" height="160" fill={`url(#${gradientId})`} />
      {scene.blobs.map((blob) => (
        <circle
          key={`${blob.cx}-${blob.cy}`}
          cx={blob.cx}
          cy={blob.cy}
          r={blob.r}
          fill={`hsl(${blob.hue} 55% 62%)`}
          opacity={blob.opacity}
        />
      ))}
    </svg>
  )
}

function downloadScene(node, filename) {
  const svg = node?.querySelector('svg')
  if (!svg) return
  const markup = new XMLSerializer().serializeToString(svg)
  const blob = new Blob([markup], { type: 'image/svg+xml' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  link.click()
  URL.revokeObjectURL(url)
}

function downloadImageUrl(url, filename) {
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  link.rel = 'noopener'
  link.target = '_blank'
  link.click()
}

function clock(seconds) {
  const whole = Math.max(0, Math.floor(seconds))
  return `0:${String(whole).padStart(2, '0')}`
}

export function MediaCard({ media, onEditImage }) {
  const frame = FRAME[media.aspect] || FRAME['1:1']
  const [root, setRoot] = useState(null)
  const [playing, setPlaying] = useState(false)
  const [elapsed, setElapsed] = useState(0)
  const duration = media.duration || 8
  const isVideo = media.kind === 'video'

  useEffect(() => {
    if (!playing) return undefined
    const timer = window.setInterval(() => {
      setElapsed((value) => {
        const next = Math.min(duration, Number((value + 0.1).toFixed(1)))
        if (next >= duration) setPlaying(false)
        return next
      })
    }, 100)
    return () => window.clearInterval(timer)
  }, [playing, duration])

  function togglePlay() {
    setPlaying((value) => {
      if (!value && elapsed >= duration) setElapsed(0)
      return !value
    })
  }

  const fileBase = media.prompt.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) || 'creation'
  const hasRemoteVideo = isVideo && typeof media.url === 'string' && media.url.length > 0
  const hasRemoteImage = !isVideo && typeof media.url === 'string' && media.url.length > 0

  function handleDownload() {
    if (hasRemoteVideo) {
      downloadImageUrl(media.url, `${fileBase}.mp4`)
      return
    }
    if (hasRemoteImage) {
      downloadImageUrl(media.url, `${fileBase}.jpg`)
      return
    }
    downloadScene(root, `${fileBase}.svg`)
  }

  return (
    <figure className="mt-3 max-w-full">
      <div ref={setRoot} className={`relative overflow-hidden rounded-2xl border border-line bg-canvas ${frame}`}>
        {hasRemoteVideo ? (
          <video
            src={media.url}
            className="h-full w-full bg-black object-contain"
            controls
            playsInline
            preload="metadata"
            aria-label={media.prompt || 'Generated video'}
          />
        ) : hasRemoteImage ? (
          <img
            src={media.url}
            alt={media.prompt || 'Generated image'}
            className="h-full w-full object-cover"
            loading="lazy"
            decoding="async"
          />
        ) : (
          <Scene prompt={media.prompt} seed={media.seed} />
        )}
        {isVideo && !hasRemoteVideo ? (
          <button
            type="button"
            onClick={togglePlay}
            aria-label={playing ? 'Pause video' : 'Play video'}
            className="absolute inset-0 grid cursor-pointer place-items-center bg-ink/10"
          >
            <span className="grid h-12 w-12 place-items-center rounded-full bg-surface/90 text-ink shadow">
              {playing ? <Pause className="h-5 w-5" aria-hidden="true" /> : <Play className="ml-0.5 h-5 w-5" aria-hidden="true" />}
            </span>
          </button>
        ) : null}
      </div>
      <figcaption className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted">
        <span>{isVideo ? 'Video' : 'Image'}</span>
        <span>{media.aspect}</span>
        {isVideo && !hasRemoteVideo ? <span>{clock(elapsed)} / {clock(duration)}</span> : null}
        {hasRemoteVideo ? <span>{clock(duration)}</span> : null}
        <button
          type="button"
          onClick={handleDownload}
          className="inline-flex h-8 cursor-pointer items-center gap-1 rounded-md px-1.5 text-ink transition-colors duration-150 hover:bg-hover focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
        >
          <Download className="h-3.5 w-3.5" aria-hidden="true" />
          Download
        </button>
        {hasRemoteImage && onEditImage ? (
          <button
            type="button"
            onClick={() => onEditImage(media.url)}
            className="inline-flex h-8 cursor-pointer items-center gap-1 rounded-md px-1.5 text-ink transition-colors duration-150 hover:bg-hover focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
          >
            <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
            Edit
          </button>
        ) : null}
      </figcaption>
      {isVideo && !hasRemoteVideo ? (
        <div className="mt-2 h-1 overflow-hidden rounded-full bg-user" aria-hidden="true">
          <div className="h-full bg-ink" style={{ width: `${Math.min(100, (elapsed / duration) * 100)}%` }} />
        </div>
      ) : null}
    </figure>
  )
}
