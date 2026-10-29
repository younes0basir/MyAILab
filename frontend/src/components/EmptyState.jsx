export function EmptyState({ name }) {
  const greeting = name
    ? `Bonjour ${name}, que voulez-vous savoir ?`
    : 'Bonjour, que voulez-vous savoir ?'

  return (
    <h1 className="hero-greeting px-1 text-center text-[1.45rem] leading-tight font-semibold tracking-tight text-balance break-words text-ink sm:text-[2.05rem]">
      {greeting}
    </h1>
  )
}
