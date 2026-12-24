const TARGET_RATE = 16000

/**
 * @param {AudioBuffer} buffer
 * @returns {Float32Array}
 */
function mixToMono(buffer) {
  const length = buffer.length
  const mono = new Float32Array(length)
  const channels = Math.max(1, buffer.numberOfChannels)
  for (let channel = 0; channel < channels; channel += 1) {
    const data = buffer.getChannelData(channel)
    for (let index = 0; index < length; index += 1) {
      mono[index] += data[index] / channels
    }
  }
  return mono
}

/**
 * @param {Float32Array} samples
 * @param {number} fromRate
 * @param {number} toRate
 * @returns {Float32Array}
 */
function resample(samples, fromRate, toRate) {
  if (fromRate === toRate) return samples
  const ratio = fromRate / toRate
  const length = Math.max(1, Math.round(samples.length / ratio))
  const output = new Float32Array(length)
  for (let index = 0; index < length; index += 1) {
    const source = index * ratio
    const left = Math.floor(source)
    const right = Math.min(left + 1, samples.length - 1)
    const mix = source - left
    output[index] = samples[left] * (1 - mix) + samples[right] * mix
  }
  return output
}

/**
 * @param {Float32Array} samples
 * @param {number} sampleRate
 * @returns {ArrayBuffer}
 */
function encodeWav(samples, sampleRate) {
  const bytes = samples.length * 2
  const buffer = new ArrayBuffer(44 + bytes)
  const view = new DataView(buffer)

  function writeString(offset, value) {
    for (let index = 0; index < value.length; index += 1) {
      view.setUint8(offset + index, value.charCodeAt(index))
    }
  }

  writeString(0, 'RIFF')
  view.setUint32(4, 36 + bytes, true)
  writeString(8, 'WAVE')
  writeString(12, 'fmt ')
  view.setUint32(16, 16, true)
  view.setUint16(20, 1, true)
  view.setUint16(22, 1, true)
  view.setUint32(24, sampleRate, true)
  view.setUint32(28, sampleRate * 2, true)
  view.setUint16(32, 2, true)
  view.setUint16(34, 16, true)
  writeString(36, 'data')
  view.setUint32(40, bytes, true)

  let offset = 44
  for (let index = 0; index < samples.length; index += 1) {
    const clipped = Math.max(-1, Math.min(1, samples[index]))
    view.setInt16(offset, clipped < 0 ? clipped * 0x8000 : clipped * 0x7fff, true)
    offset += 2
  }

  return buffer
}

/**
 * Convert a recorded blob (usually WebM/Opus) into a 16 kHz mono WAV file.
 * @param {Blob} blob
 * @param {string} [name]
 * @returns {Promise<File>}
 */
export async function blobToWavFile(blob, name = 'speech.wav') {
  const context = new AudioContext()
  try {
    const decoded = await context.decodeAudioData(await blob.arrayBuffer())
    const mono = mixToMono(decoded)
    const samples = resample(mono, decoded.sampleRate, TARGET_RATE)
    const wav = encodeWav(samples, TARGET_RATE)
    return new File([wav], name, { type: 'audio/wav' })
  } finally {
    await context.close().catch(() => {})
  }
}
