import { findImageModel, IMAGE_MODELS } from '../data/imageModels.js'

export function ImageModelPicker({ modelId, onChange, disabled = false }) {
  const selected = findImageModel(modelId)

  return (
    <label className="inline-flex h-8 items-center gap-1.5 rounded-full border border-line bg-surface/80 px-2 text-xs font-medium text-ink">
      <span className="sr-only">Image model</span>
      <span className="grid h-5 w-5 place-items-center rounded-full bg-accent text-[10px] font-semibold text-accent-ink" aria-hidden="true">
        {selected.mark}
      </span>
      <select
        value={selected.id}
        disabled={disabled}
        onChange={(event) => onChange(event.target.value)}
        className="max-w-[9.5rem] cursor-pointer bg-transparent text-xs font-medium text-ink outline-none disabled:cursor-not-allowed disabled:opacity-60"
        aria-label="Image model"
      >
        {IMAGE_MODELS.map((model) => (
          <option key={model.id} value={model.id}>
            {model.name}
          </option>
        ))}
      </select>
    </label>
  )
}
