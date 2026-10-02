export const IMAGE_MODELS = [
  {
    id: 'flux-klein-4b',
    modelKey: 'black-forest-labs/flux.2-klein-4b',
    name: 'FLUX.2 Klein 4B',
    mark: 'F',
    blurb: 'Fast 1024×1024 stills (direct NVIDIA key).',
  },
  {
    id: 'qwen-image',
    modelKey: 'qwen-image',
    name: 'Qwen-Image',
    mark: 'Q',
    blurb: 'Rich detail and typography (same Nvidia_API_KEY as FLUX).',
  },
  {
    id: 'sd35-large',
    modelKey: 'stabilityai/stable-diffusion-3.5-large',
    name: 'SD 3.5 Large',
    mark: 'S',
    blurb: 'Stability AI quality and prompt fidelity (Nvidia_API_KEY).',
  },
  {
    id: 'puter',
    modelKey: 'puter',
    name: 'Puter',
    mark: 'P',
    blurb: 'Default Puter text-to-image. Runs in the browser on your Puter account.',
    provider: 'puter',
  },
]

export const DEFAULT_IMAGE_MODEL_ID = 'flux-klein-4b'

export function findImageModel(modelId) {
  return IMAGE_MODELS.find((model) => model.id === modelId) ?? IMAGE_MODELS[0]
}

export function findImageModelByKey(modelKey) {
  return IMAGE_MODELS.find((model) => model.modelKey === modelKey) ?? IMAGE_MODELS[0]
}
