import { Pencil, Pin, PinOff, Share, Trash2 } from 'lucide-react'
import { Menu, MenuItem } from './Menu.jsx'

export function ConversationContextMenu({
  conversation,
  position,
  onClose,
  triggerRef,
  onRename,
  onTogglePin,
  onShare,
  onDelete,
}) {
  return (
    <Menu
      open={Boolean(conversation)}
      onClose={onClose}
      x={position?.left ?? 0}
      y={position?.top ?? 0}
      triggerRef={triggerRef}
      label="Conversation actions"
    >
      {conversation ? (
        <>
          <MenuItem icon={Pencil} onClick={() => onRename(conversation)}>Rename</MenuItem>
          <MenuItem
            icon={conversation.pinned ? PinOff : Pin}
            onClick={() => {
              onTogglePin(conversation.id)
              onClose()
            }}
          >
            {conversation.pinned ? 'Unpin' : 'Pin'}
          </MenuItem>
          <MenuItem
            icon={Share}
            onClick={() => {
              onShare(conversation)
              onClose()
            }}
          >
            Share
          </MenuItem>
          <div className="my-1 border-t border-line" role="separator" />
          <MenuItem
            icon={Trash2}
            tone="danger"
            onClick={() => {
              onDelete(conversation)
              onClose()
            }}
          >
            Delete
          </MenuItem>
        </>
      ) : null}
    </Menu>
  )
}
