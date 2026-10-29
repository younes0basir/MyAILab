export const settingsFieldClass =
  'h-11 w-full rounded-[10px] border border-line bg-canvas px-3.5 text-sm text-ink outline-none transition-[border-color,box-shadow,background-color] duration-200 placeholder:text-muted/80 hover:border-[color-mix(in_srgb,var(--accent)_28%,var(--line))] focus:border-accent focus:bg-surface focus:shadow-[0_0_0_4px_rgba(37,99,235,0.14)]'

export const settingsSelectClass =
  `${settingsFieldClass} settings-select cursor-pointer pr-11`

export const settingsLabelClass =
  'text-[13px] font-medium tracking-[-0.01em] text-ink/80'

export const settingsPrimaryBtnClass =
  'inline-flex h-10 cursor-pointer items-center justify-center gap-2 rounded-[10px] bg-accent px-4 text-sm font-medium text-accent-ink shadow-[0_1px_2px_rgba(32,33,36,0.08)] transition-[background-color,transform] duration-200 hover:bg-accent-hover active:scale-[0.98] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent disabled:cursor-wait disabled:opacity-55 disabled:shadow-none'

export const settingsSecondaryBtnClass =
  'inline-flex h-10 cursor-pointer items-center justify-center gap-2 rounded-[10px] border border-line bg-surface px-4 text-sm font-medium text-ink transition-[background-color,border-color,transform] duration-200 hover:border-[color-mix(in_srgb,var(--accent)_30%,var(--line))] hover:bg-hover active:scale-[0.98] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent disabled:cursor-not-allowed disabled:opacity-50'

export const settingsGhostBtnClass =
  'inline-flex h-9 cursor-pointer items-center justify-center rounded-xl px-3 text-xs font-medium text-muted transition-colors duration-150 hover:bg-hover hover:text-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink disabled:opacity-50'

export const settingsDangerBtnClass =
  'inline-flex h-10 cursor-pointer items-center justify-center rounded-[10px] border border-danger/30 bg-danger/8 px-4 text-sm font-medium text-danger transition-[background-color,transform] duration-200 hover:bg-danger/14 active:scale-[0.98] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-danger disabled:opacity-50'
