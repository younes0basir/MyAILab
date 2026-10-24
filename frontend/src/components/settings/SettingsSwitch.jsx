/**
 * @param {{
 *   id: string,
 *   checked: boolean,
 *   disabled?: boolean,
 *   onChange: (next: boolean) => void,
 *   label: string,
 * }} props
 */
export function SettingsSwitch({ id, checked, disabled, onChange, label }) {
  return (
    <button
      id={id}
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full border transition-[background-color,border-color,box-shadow] duration-200 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink disabled:cursor-not-allowed disabled:opacity-45 ${
        checked
          ? 'border-transparent bg-accent shadow-[0_0_0_3px_color-mix(in_srgb,var(--ink)_12%,transparent)]'
          : 'border-line bg-canvas'
      }`}
    >
      <span
        className={`inline-block h-4 w-4 rounded-full bg-surface shadow-sm transition-transform duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] ${
          checked ? 'translate-x-[22px]' : 'translate-x-1'
        }`}
      />
    </button>
  )
}
