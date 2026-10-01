export function EmptyState({ name }) {
  const greeting = name
    ? `Bonjour ${name}, que voulez-vous savoir ?`
    : 'Bonjour, que voulez-vous savoir ?'

  return (
    <h1 className="hero-greeting text-center text-[1.7rem] leading-tight font-medium tracking-tight text-balance text-[#F5F5F0] sm:text-[2.05rem]">
      {greeting}
    </h1>
  )
}
