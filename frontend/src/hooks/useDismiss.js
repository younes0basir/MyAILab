import { useEffect, useRef } from 'react'

export function useDismiss(open, onClose) {
  const ref = useRef(null)
  const portalRef = useRef(null)
  const onCloseRef = useRef(onClose)
  onCloseRef.current = onClose

  useEffect(() => {
    if (!open) return undefined

    function onPointerDown(event) {
      if (ref.current?.contains(event.target) || portalRef.current?.contains(event.target)) return
      onCloseRef.current()
    }

    function onKeyDown(event) {
      if (event.key !== 'Escape') return
      event.stopPropagation()
      onCloseRef.current()
    }

    document.addEventListener('pointerdown', onPointerDown)
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('pointerdown', onPointerDown)
      document.removeEventListener('keydown', onKeyDown)
    }
  }, [open])

  return { ref, portalRef }
}
