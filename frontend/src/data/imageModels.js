export const IMAGE_MODELS = [
  {
    id: 'cloudinary-flux-2-flash',
    modelKey: 'cloudinary/flux-2-flash',
    name: 'FLUX.2 Flash',
    mark: 'F',
    blurb: 'Fast image generation through Cloudinary. Uses the shared monthly image allowance.',
  },
  {
    id: 'flux-klein-4b',
    modelKey: 'black-forest-labs/flux.2-klein-4b',
    editModelKey: 'tool/flux.2-klein-4b-edit',
    name: 'FLUX.2 Klein 4B',
    mark: 'F',
    blurb: 'Text-to-image, or attach up to 8 images to edit them (direct NVIDIA key).',
    supportsEdit: true,
    maxReferenceImages: 8,
  },
  {
    id: 'flux-3-image-klein',
    modelKey: 'black-forest-labs/flux-3-image-klein',
    name: 'FLUX.3 Image Klein',
    mark: '3',
    blurb: 'Undistilled FLUX.3 Klein base. 1024×1024, up to 50 steps (direct NVIDIA key).',
    defaultSteps: 50,
    defaultCfgScale: 3.5,
  },
  {
    id: 'qwen-image',
    modelKey: 'qwen-image',
    name: 'Qwen-Image',
    mark: 'Q',
    blurb: 'Rich detail and typography (same Nvidia_API_KEY as FLUX).',
  },
  {
    id: 'qwen-image-edit-nvpcb',
    modelKey: 'qwen-image-edit-nvpcb-ovsl2sl',
    name: 'Qwen Image Edit (NVPCB)',
    mark: 'E',
    blurb:
      'PCB solder-light sim-to-real: upload an Omniverse crop (PNG/JPEG). Uses NVIDIA NIM with your existing Nvidia_API_KEY.',
    requiresSourceImage: true,
    defaultSteps: 30,
    defaultCfgScale: 4,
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

export const DEFAULT_IMAGE_MODEL_ID = 'cloudinary-flux-2-flash'
export const EDIT_IMAGE_MODEL_ID = 'flux-klein-4b'

function defaultImageModel() {
  return IMAGE_MODELS.find((model) => model.id === DEFAULT_IMAGE_MODEL_ID) ?? IMAGE_MODELS[0]
}

export function findImageModel(modelId) {
  return IMAGE_MODELS.find((model) => model.id === modelId) ?? defaultImageModel()
}

export function findImageModelByKey(modelKey) {
  return IMAGE_MODELS.find((model) => model.modelKey === modelKey) ?? defaultImageModel()
}
