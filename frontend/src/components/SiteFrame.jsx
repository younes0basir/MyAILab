import { SiteHeader } from './SiteHeader.jsx'

export function SiteFrame({ children }) {
  return (
    <div className="swiss">
      <SiteHeader />
      <div className="flex flex-1 flex-col">{children}</div>
    </div>
  )
}
