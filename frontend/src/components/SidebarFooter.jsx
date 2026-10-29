import { Settings, Boxes, Wrench } from 'lucide-react'
import { NavLink } from 'react-router-dom'
import { SidebarTooltip } from './SidebarTooltip.jsx'
import { UserProfile } from './UserProfile.jsx'

const rowClass = 'flex h-10 w-full cursor-pointer items-center gap-2 rounded-[10px] px-2 text-sm text-[var(--sidebar-ink)] transition-colors duration-200 hover:bg-[var(--sidebar-hover)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent'
const iconClass = 'inline-flex h-10 w-11 cursor-pointer items-center justify-center rounded-[10px] text-[var(--sidebar-muted)] transition-colors duration-200 hover:bg-[var(--sidebar-hover)] hover:text-[var(--sidebar-ink)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent'

function navClass(collapsed) {
  return ({ isActive }) =>
    `${collapsed ? iconClass : rowClass}${isActive ? ' bg-[var(--sidebar-active)]' : ''}`
}

function AgentStudioButton({ collapsed }) {
  const link = (
    <NavLink
      to="/app/agents"
      aria-label="Agent Studio"
      className={navClass(collapsed)}
    >
      <Boxes className="h-4 w-4 shrink-0" aria-hidden="true" />
      {collapsed ? null : <span>Agent Studio</span>}
    </NavLink>
  )

  return (
    <div className={collapsed ? 'flex justify-center' : ''}>
      {collapsed ? <SidebarTooltip label="Agent Studio">{link}</SidebarTooltip> : link}
    </div>
  )
}

function ToolsButton({ collapsed }) {
  const link = (
    <NavLink to="/app/tools" aria-label="Tools" className={navClass(collapsed)}>
      <Wrench className="h-4 w-4 shrink-0" aria-hidden="true" />
      {collapsed ? null : <span>Tools</span>}
    </NavLink>
  )

  return (
    <div className={collapsed ? 'flex justify-center' : ''}>
      {collapsed ? <SidebarTooltip label="Tools">{link}</SidebarTooltip> : link}
    </div>
  )
}

function SettingsButton({ collapsed }) {
  const link = (
    <NavLink
      to="/app/settings"
      aria-label="Account settings"
      className={navClass(collapsed)}
    >
      <Settings className="h-4 w-4 shrink-0" aria-hidden="true" />
      {collapsed ? null : <span>Settings</span>}
    </NavLink>
  )

  return (
    <div className={collapsed ? 'flex justify-center' : ''}>
      {collapsed ? <SidebarTooltip label="Account settings">{link}</SidebarTooltip> : link}
    </div>
  )
}

export function SidebarFooter({ collapsed }) {
  return (
    <div className="shrink-0 border-t border-[var(--sidebar-line)] p-2">
      {collapsed ? (
        <div className="flex flex-col items-center gap-1">
          <AgentStudioButton collapsed />
          <ToolsButton collapsed />
          <SettingsButton collapsed />
          <UserProfile collapsed />
        </div>
      ) : (
        <div className="space-y-0.5">
          <AgentStudioButton />
          <ToolsButton />
          <SettingsButton />
          <UserProfile />
        </div>
      )}
    </div>
  )
}
